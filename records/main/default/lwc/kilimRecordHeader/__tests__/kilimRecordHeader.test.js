import { createElement } from 'lwc';
import KilimRecordHeader from 'c/kilimRecordHeader';

jest.mock('@salesforce/i18n/locale', () => ({ default: 'en-GB' }), { virtual: true });
jest.mock('@salesforce/i18n/timeZone', () => ({ default: 'America/Los_Angeles' }), { virtual: true });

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
        ['p', 'c-kilim-badge', 'dl', '.kilim-actions'].forEach((selector) => expect(find(element, selector)).toBeNull());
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


    it('formats date and number fields', () => {
        const element = mount({
            fields: [
                { label: 'Closes', value: '2027-02-05', type: 'date' },
                { label: 'Rate', value: 0.0004, type: 'number' },
                { label: 'Value', value: 12500, type: 'number' },
                { label: 'Due', value: 'soon', type: 'date' }
            ]
        });
        expect(findAll(element, 'dd').map((dd) => dd.textContent)).toEqual(['5 Feb 2027', '0.0004', '12,500', 'soon']);
    });

    it('keeps fields with the same or no label', () => {
        const errors = jest.spyOn(console, 'error');
        const warnings = jest.spyOn(console, 'warn');
        const element = mount({ fields: [{ value: 'a' }, { value: 'b' }, { label: 'X', value: 'c' }, { label: 'X', value: 'd' }] });
        expect(findAll(element, 'dd').map((dd) => dd.textContent)).toEqual(['a', 'b', 'c', 'd']);
        expect([...errors.mock.calls, ...warnings.mock.calls]).toEqual([]);
    });

    it.each(['https://example.com/a', 'HTTP://example.com', 'mailto:a@example.com', 'tel:+90', '/lightning/r/x', 'page?x=1:2', '#top'])(
        'links %s',
        (href) => {
            const element = mount({ fields: [{ label: 'Site', value: 'x', href }] });
            expect(find(element, 'dd a').getAttribute('href')).toBe(href);
        }
    );

    it.each(['javascript:alert(1)', ' JavaScript:alert(1)', 'java\tscript:alert(1)', 'data:text/html,x', 'vbscript:x'])(
        'does not link %j',
        (href) => {
            const element = mount({ fields: [{ label: 'Site', value: 'x', href }] });
            expect(find(element, 'dd a')).toBeNull();
            expect(find(element, 'dd').textContent).toBe('x');
        }
    );

    it.each([
        ['saffron studio set', 'SS'],
        ['  Example  ', 'E']
    ])('shows the initials of "%s" as decoration', (title, initials) => {
        const mark = find(mount({ title }), '.kilim-initials');
        expect(mark.textContent).toBe(initials);
        expect(mark.getAttribute('aria-hidden')).toBe('true');
    });
});
