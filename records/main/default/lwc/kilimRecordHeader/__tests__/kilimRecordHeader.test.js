import { createElement } from 'lwc';
import KilimRecordHeader from 'c/kilimRecordHeader';

function mount(props) {
    const element = createElement('c-kilim-record-header', { is: KilimRecordHeader });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const findAll = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];

describe('c-kilim-record-header', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('shows only the title when that is all there is', () => {
        const element = mount({ title: 'Example Trading' });
        expect(find(element, 'h2').textContent).toBe('Example Trading');
        ['p', 'c-kilim-badge', 'dl', '.actions'].forEach((selector) => expect(find(element, selector)).toBeNull());
    });

    it('shows subtitle, badge and fields; zero and false are values', () => {
        const element = mount({
            title: 'Example Trading',
            subtitle: 'Customer',
            badgeLabel: 'Active',
            badgeVariant: 'success',
            fields: [
                { label: 'Open', value: 0 },
                { label: 'Blocked', value: false },
                { label: 'Owner', value: null },
                { label: 'Site', value: 'Example', href: '/site' }
            ]
        });
        expect(find(element, 'p').textContent).toBe('Customer');
        expect(find(element, 'c-kilim-badge').label).toBe('Active');
        expect(find(element, 'c-kilim-badge').variant).toBe('success');
        expect(findAll(element, 'dt').map((dt) => dt.textContent)).toEqual(['Open', 'Blocked', 'Owner', 'Site']);
        expect(findAll(element, 'dd').map((dd) => dd.textContent)).toEqual(['0', 'false', '—', 'Example']);
        expect(find(element, 'dd a').getAttribute('href')).toBe('/site');
    });

    it('fires action with the name of the button used', () => {
        const element = mount({
            title: 'Example Trading',
            actions: [
                { name: 'edit', label: 'Edit' },
                { name: 'delete', label: 'Delete', variant: 'destructive', disabled: true }
            ]
        });
        const handler = jest.fn();
        element.addEventListener('action', (event) => handler(event.detail));
        const buttons = findAll(element, 'lightning-button');
        expect(buttons.map((button) => [button.label, button.variant, button.disabled])).toEqual([
            ['Edit', 'neutral', false],
            ['Delete', 'destructive', true]
        ]);
        buttons[0].dispatchEvent(new CustomEvent('click'));
        expect(handler).toHaveBeenCalledWith({ name: 'edit' });
    });
});
