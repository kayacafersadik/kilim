import { createElement } from 'lwc';
import KilimKanban from 'c/kilimKanban';

jest.mock('@salesforce/label/c.Kilim_MoveTo', () => ({ default: 'Move {0} to {1}' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_Moved', () => ({ default: 'Moved {0} to {1}, position {2} of {3}.' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_NotMoved', () => ({ default: '{0} was not moved.' }), { virtual: true });

const data = () => [
    { id: 'new', label: 'New', cards: [{ id: 'a', title: 'Alpha' }, { id: 'b', title: 'Beta', badgeLabel: 'Late', badgeVariant: 'error' }] },
    { id: 'doing', label: 'Doing', cards: [{ id: 'c', title: 'Gamma' }] },
    { id: 'done', label: 'Done', cards: [] }
];

function mount(columns = data()) {
    const element = createElement('c-kilim-kanban', { is: KilimKanban });
    element.columns = columns;
    const moves = jest.fn();
    element.addEventListener('move', (event) => moves(event.detail));
    document.body.appendChild(element);
    return { element, moves };
}
const findAll = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const layout = (element) => findAll(element, 'section').map((section) => [...section.querySelectorAll('li')].map((li) => li.dataset.card).join(''));
const arrow = (element, card, direction) => find(element, `button[data-card="${card}"][data-direction="${direction}"]`);
const fire = (node, type) => {
    const event = new CustomEvent(type, { bubbles: true, cancelable: true });
    event.dataTransfer = { setData: jest.fn() };
    node.dispatchEvent(event);
    return event;
};

describe('c-kilim-kanban', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('shows columns, counts, badges and an empty column', () => {
        const { element } = mount();
        expect(layout(element)).toEqual(['ab', 'c', '']);
        expect(findAll(element, '.kilim-count').map((node) => node.textContent)).toEqual(['2', '1', '0']);
        expect(find(element, 'c-kilim-badge').label).toBe('Late');
        expect(findAll(element, '.kilim-none')).toHaveLength(1);
        expect(arrow(element, 'a', 'right').getAttribute('aria-label')).toBe('Move Alpha to Doing');
    });

    it('moves by its buttons, announces it, keeps focus and leaves the data alone', async () => {
        const columns = data();
        const { element, moves } = mount(columns);
        arrow(element, 'a', 'right').click();
        await Promise.resolve();
        expect(moves).toHaveBeenCalledWith({ cardId: 'a', fromColumn: 'new', toColumn: 'doing', fromIndex: 0, toIndex: 0 });
        expect(layout(element)).toEqual(['b', 'ac', '']);
        expect(find(element, '[role="status"]').textContent).toBe('Moved Alpha to Doing, position 1 of 2.');
        expect(element.shadowRoot.activeElement).toBe(arrow(element, 'a', 'right'));
        arrow(element, 'a', 'down').click();
        await Promise.resolve();
        expect(layout(element)).toEqual(['b', 'ca', '']);
        expect(element.shadowRoot.activeElement).toBe(arrow(element, 'a', 'down'));
        expect(arrow(element, 'a', 'down').getAttribute('aria-disabled')).toBe('true');
        expect(columns).toEqual(data());
    });

    it('does nothing from an arrow that leads off the board', async () => {
        const { element, moves } = mount();
        arrow(element, 'a', 'left').click();
        arrow(element, 'a', 'up').click();
        await Promise.resolve();
        expect(moves).not.toHaveBeenCalled();
        expect(layout(element)).toEqual(['ab', 'c', '']);
    });

    it('stays put when move is cancelled', async () => {
        const { element } = mount();
        element.addEventListener('move', (event) => event.preventDefault());
        arrow(element, 'a', 'right').click();
        await Promise.resolve();
        expect(layout(element)).toEqual(['ab', 'c', '']);
        expect(find(element, '[role="status"]').textContent).toBe('Alpha was not moved.');
    });

    it('moves by drag to the end of a column, and onto a card', async () => {
        const { element, moves } = mount();
        const done = find(element, 'section[data-column="done"]');
        fire(find(element, 'li[data-card="a"]'), 'dragstart');
        expect(fire(done, 'dragover').defaultPrevented).toBe(true);
        fire(done, 'drop');
        await Promise.resolve();
        expect(layout(element)).toEqual(['b', 'c', 'a']);

        fire(find(element, 'li[data-card="b"]'), 'dragstart');
        fire(find(element, 'li[data-card="c"]'), 'drop');
        await Promise.resolve();
        expect(layout(element)).toEqual(['', 'bc', 'a']);
        expect(moves).toHaveBeenCalledTimes(2);
        expect(moves).toHaveBeenLastCalledWith({ cardId: 'b', fromColumn: 'new', toColumn: 'doing', fromIndex: 0, toIndex: 0 });
    });

    it('ignores a drop on itself and a drag from outside', async () => {
        const { element, moves } = mount();
        const done = find(element, 'section[data-column="done"]');
        expect(fire(done, 'dragover').defaultPrevented).toBe(false);
        fire(done, 'drop');
        fire(find(element, 'li[data-card="a"]'), 'dragstart');
        fire(find(element, 'li[data-card="a"]'), 'drop');
        await Promise.resolve();
        expect(moves).not.toHaveBeenCalled();
        expect(layout(element)).toEqual(['ab', 'c', '']);
    });

    it('takes new columns from the caller', async () => {
        const { element } = mount();
        element.columns = [{ id: 'x', label: 'X', cards: [{ id: 'z', title: 'Zed' }] }];
        await Promise.resolve();
        expect(layout(element)).toEqual(['z']);
    });


    it('does not duplicate a card when the listener sets the columns itself', async () => {
        const { element } = mount();
        element.addEventListener('move', () => {
            element.columns = [
                { id: 'new', label: 'New', cards: [{ id: 'b', title: 'Beta' }] },
                { id: 'doing', label: 'Doing', cards: [{ id: 'a', title: 'Alpha' }, { id: 'c', title: 'Gamma' }] },
                { id: 'done', label: 'Done', cards: [] }
            ];
        });
        arrow(element, 'a', 'right').click();
        await Promise.resolve();
        expect(layout(element)).toEqual(['b', 'ac', '']);
        expect(find(element, '[role="status"]').textContent).toBe('Moved Alpha to Doing, position 1 of 2.');
    });

    it('shows where a dragged card would land', async () => {
        const { element } = mount();
        const marked = () => findAll(element, '.kilim-over').map((node) => node.dataset.card || node.dataset.column);
        const done = find(element, 'section[data-column="done"]');
        fire(find(element, 'li[data-card="a"]'), 'dragstart');
        fire(find(element, 'li[data-card="c"]'), 'dragover');
        await Promise.resolve();
        expect(marked()).toEqual(['doing', 'c']);
        fire(done, 'dragover');
        await Promise.resolve();
        expect(marked()).toEqual(['done']);
        fire(done, 'dragleave');
        await Promise.resolve();
        expect(marked()).toEqual([]);
        fire(done, 'dragover');
        fire(find(element, 'li[data-card="a"]'), 'dragend');
        await Promise.resolve();
        expect(marked()).toEqual([]);
    });

    it('shows the summary a column brings', () => {
        const columns = data();
        columns[0].summary = '6,000';
        const { element } = mount(columns);
        expect(findAll(element, '.kilim-summary').map((node) => node.textContent)).toEqual(['6,000']);
    });
});

describe('c-kilim-kanban rich cards', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('shows the card mark and a footer with the owner and the badge', () => {
        const { element } = mount([
            { id: 'new', label: 'New', tone: 'teal', cards: [{ id: 'a', title: 'Alpha', avatarName: 'Alpha Beta', owner: 'Ada Lee', badgeLabel: '80%' }] }
        ]);
        const avatars = findAll(element, 'c-kilim-avatar');
        expect(avatars.map((avatar) => [avatar.name, avatar.tone])).toEqual([
            ['Alpha Beta', 'teal'],
            ['Ada Lee', 'stone']
        ]);
        expect(find(element, '.kilim-owner-name').textContent).toBe('Ada Lee');
        expect(find(element, '.kilim-owner c-kilim-badge').label).toBe('80%');
        expect(findAll(element, 'c-kilim-badge').length).toBe(1);
    });

    it('keeps a plain card without marks or footer', () => {
        const { element } = mount();
        expect(findAll(element, 'c-kilim-avatar').length).toBe(0);
        expect(find(element, '.kilim-owner')).toBeNull();
    });
});
