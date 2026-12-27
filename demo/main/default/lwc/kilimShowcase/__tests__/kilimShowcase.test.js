import { createElement } from 'lwc';
import KilimShowcase from 'c/kilimShowcase';

const PARTS = [
    'stat-tile',
    'record-header',
    'stage-path',
    'filter-bar',
    'data-list',
    'kanban',
    'approval-steps',
    'timeline',
    'badge',
    'empty-state',
    'tabs',
    'queue',
    'alert',
    'skeleton'
];

function mount() {
    const element = createElement('c-kilim-showcase', { is: KilimShowcase });
    document.body.appendChild(element);
    return element;
}
const part = (element, name) =>
    name === 'tabs'
        ? [...element.shadowRoot.querySelectorAll('c-kilim-tabs')].find((tabs) => tabs.label === 'View')
        : element.shadowRoot.querySelector(`c-kilim-${name}`);
const fire = (node, type, detail) => node.dispatchEvent(new CustomEvent(type, { detail }));
const row = (element, id) => part(element, 'data-list').rows.find((item) => item.id === id);

describe('c-kilim-showcase', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('renders every part', () => {
        const element = mount();
        PARTS.forEach((name) => expect(part(element, name)).not.toBeNull());
    });

    it('filters the list and the board, and clears again', async () => {
        const element = mount();
        fire(part(element, 'filter-bar'), 'change', { search: 'indigo', filters: { stage: '', priority: '' } });
        await Promise.resolve();
        expect(part(element, 'data-list').rows.map((item) => item.id)).toEqual(['d3']);
        expect(part(element, 'kanban').columns.flatMap((column) => column.cards)).toHaveLength(1);

        fire(part(element, 'filter-bar'), 'change', { search: 'nothing', filters: {} });
        await Promise.resolve();
        fire(element.shadowRoot.querySelector('.kilim-no-match'), 'action');
        await Promise.resolve();
        expect(part(element, 'data-list').rows).toHaveLength(5);
    });

    it('keeps a kanban move in the data and writes it to the timeline', async () => {
        const element = mount();
        fire(part(element, 'kanban'), 'move', { cardId: 'd1', fromColumn: 'new', toColumn: 'proposal', toIndex: 0 });
        await Promise.resolve();
        expect(row(element, 'd1').stage).toBe('proposal');
        expect(part(element, 'kanban').columns[2].cards.map((card) => card.id)).toEqual(['d1', 'd4']);
        expect(part(element, 'stage-path').current).toBe('proposal');
        expect(part(element, 'timeline').entries).toHaveLength(3);
    });

    it('wires the list, header, stage path, approvals and reset', async () => {
        const element = mount();
        fire(part(element, 'data-list'), 'rowclick', { key: 'd3' });
        await Promise.resolve();
        expect(part(element, 'record-header').title).toBe('Indigo wall pieces');

        fire(part(element, 'record-header'), 'action', { name: 'won' });
        await Promise.resolve();
        expect(part(element, 'stage-path').outcome).toBe('won');

        fire(part(element, 'stage-path'), 'select', { value: 'new' });
        await Promise.resolve();
        expect(row(element, 'd3').stage).toBe('new');
        expect(part(element, 'stage-path').outcome).toBeUndefined();

        fire(part(element, 'approval-steps'), 'approve', { id: 'a2' });
        await Promise.resolve();
        expect(part(element, 'approval-steps').approvers[1].status).toBe('approved');

        fire(element.shadowRoot.querySelector('.kilim-reset'), 'action');
        await Promise.resolve();
        expect(part(element, 'approval-steps').approvers[1].status).toBe('pending');
        expect(part(element, 'timeline').entries).toHaveLength(2);
    });


    it('moves a deal to its group when the stage is picked in the list', async () => {
        const element = mount();
        fire(part(element, 'data-list'), 'cellchange', { key: 'd3', field: 'stage', value: 'won' });
        await Promise.resolve();
        const lists = [...element.shadowRoot.querySelectorAll('c-kilim-data-list')];
        expect(lists.map((list) => [list.tone, list.rows.length])).toEqual([['indigo', 4], ['green', 1]]);
        expect(part(element, 'stage-path').outcome).toBe('won');
    });

    it('counts only selected rows that are on screen, and brings them back with the filter', async () => {
        const element = mount();
        const count = () => element.shadowRoot.querySelector('.kilim-selection').textContent;
        fire(part(element, 'data-list'), 'selectionchange', { selectedKeys: ['d1', 'd3'], keptKeys: ['d1', 'd3'] });
        await Promise.resolve();
        expect(count()).toBe('2 selected');
        fire(part(element, 'filter-bar'), 'change', { search: 'indigo', filters: {} });
        await Promise.resolve();
        expect(count()).toBe('1 selected');
        fire(part(element, 'filter-bar'), 'change', { search: '', filters: {} });
        await Promise.resolve();
        expect(count()).toBe('2 selected');
    });

    it('shows one empty state when nothing matches', async () => {
        const element = mount();
        fire(part(element, 'filter-bar'), 'change', { search: 'nothing', filters: {} });
        await Promise.resolve();
        expect(part(element, 'data-list')).toBeNull();
        expect(element.shadowRoot.querySelector('.kilim-no-match')).not.toBeNull();
    });

    it('formats the close date, shows no delta while nothing is won, and words the history', async () => {
        const element = mount();
        const header = part(element, 'record-header');
        expect(header.fields.find((field) => field.label === 'Closes').type).toBe('date');
        const won = () => [...element.shadowRoot.querySelectorAll('c-kilim-stat-tile')][3];
        expect(won().delta).toBeUndefined();
        fire(part(element, 'stage-path'), 'select', { value: 'new' });
        await Promise.resolve();
        expect(part(element, 'timeline').entries.at(-1).title).toBe('Saffron studio set: stage changed to New');
        fire(header, 'action', { name: 'won' });
        await Promise.resolve();
        expect(won().delta).toBe('+1');
    });

    it('has only prefixed classes in every part it renders', () => {
        const unsafe = [];
        const walk = (root) =>
            root.querySelectorAll('*').forEach((node) => {
                if (node.tagName.startsWith('LIGHTNING-')) {
                    return;
                }
                node.classList.forEach((name) => !name.startsWith('kilim-') && unsafe.push(name));
                if (node.shadowRoot) {
                    walk(node.shadowRoot);
                }
            });
        walk(mount().shadowRoot);
        expect(unsafe).toEqual([]);
    });

    it('shows only the list or only the board when its tab is chosen', async () => {
        const element = mount();
        fire(part(element, 'tabs'), 'select', { value: 'board' });
        await Promise.resolve();
        expect(part(element, 'data-list')).toBeNull();
        expect(part(element, 'kanban')).not.toBeNull();

        fire(part(element, 'tabs'), 'select', { value: 'list' });
        await Promise.resolve();
        expect(part(element, 'data-list')).not.toBeNull();
        expect(part(element, 'kanban')).toBeNull();
    });

    it('approves from the queue and moves on to the next approver', async () => {
        const element = mount();
        const [first] = part(element, 'queue').items;
        expect(first.title).toBe('Finance reviewer');
        fire(part(element, 'queue'), 'action', { id: first.id });
        await Promise.resolve();
        expect(part(element, 'approval-steps').approvers[1].status).toBe('approved');
        expect(part(element, 'queue').items[0].title).toBe('Director');
    });

    it('opens a high priority deal from the queue', async () => {
        const element = mount();
        fire(part(element, 'queue'), 'action', { id: 'd3' });
        await Promise.resolve();
        expect(part(element, 'record-header').title).toBe('Indigo wall pieces');
    });

    it('gives every board card a mark and an owner', () => {
        const element = mount();
        const cards = part(element, 'kanban').columns.flatMap((column) => column.cards);
        expect(cards.every((card) => card.avatarName && card.owner)).toBe(true);
    });

    it('puts the chosen theme on the page', async () => {
        const element = mount();
        const page = element.shadowRoot.querySelector('.kilim-page');
        expect(page.classList).toContain('kilim-theme-soft');
        const [picker] = element.shadowRoot.querySelectorAll('c-kilim-tabs');
        expect(picker.tabs.map((tab) => tab.value)).toEqual(['soft', 'ledger', 'night', 'studio']);

        fire(picker, 'select', { value: 'night' });
        await Promise.resolve();
        expect(page.classList).toContain('kilim-theme-night');
        expect(page.classList).not.toContain('kilim-theme-soft');
    });

    it('hides a dismissed message until the demo is reset', async () => {
        const element = mount();
        fire(element.shadowRoot.querySelector('c-kilim-alert[data-overdue]'), 'dismiss');
        await Promise.resolve();
        expect(element.shadowRoot.querySelector('c-kilim-alert[data-overdue]')).toBeNull();
        fire(element.shadowRoot.querySelector('c-kilim-empty-state.kilim-reset'), 'action');
        await Promise.resolve();
        expect(element.shadowRoot.querySelector('c-kilim-alert[data-overdue]')).not.toBeNull();
    });
});
