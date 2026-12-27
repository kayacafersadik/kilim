import { createElement } from 'lwc';
import KilimStatTile from 'c/kilimStatTile';

function mount(props) {
    const element = createElement('c-kilim-stat-tile', { is: KilimStatTile });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);

describe('c-kilim-stat-tile', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('shows a zero value, without delta or action', () => {
        const element = mount({ label: 'Open cases', value: 0 });
        expect(find(element, '.kilim-label').textContent).toBe('Open cases');
        expect(find(element, '.kilim-value').textContent).toBe('0');
        expect(find(element, '.kilim-delta')).toBeNull();
        expect(find(element, 'a')).toBeNull();
        expect(find(element, 'button')).toBeNull();
    });

    it.each([
        ['up', 'c.Kilim_Up'],
        ['down', 'c.Kilim_Down'],
        ['flat', 'c.Kilim_NoChange']
    ])('says the direction %s in words', (deltaDirection, name) => {
        const element = mount({ label: 'Orders', value: 12, delta: '3', deltaDirection });
        expect(find(element, '.kilim-mark').getAttribute('aria-hidden')).toBe('true');
        expect(find(element, '.kilim-sr-only').textContent).toContain(name);
        expect(find(element, '.kilim-amount').textContent).toBe('3');
    });

    it('shows a delta without a direction as it is', () => {
        const element = mount({ label: 'Orders', value: 12, delta: 0 });
        expect(find(element, '.kilim-amount').textContent).toBe('0');
        expect(find(element, '.kilim-mark')).toBeNull();
    });

    it('is a named link when it has an href', () => {
        const element = mount({ label: 'Orders', value: 12, href: '/orders', clickable: true });
        expect(find(element, 'a').getAttribute('href')).toBe('/orders');
        expect(find(element, 'a').getAttribute('aria-label')).toBe('Orders: 12');
        expect(find(element, 'button')).toBeNull();
    });

    it('is a button that fires select when clickable', () => {
        const element = mount({ label: 'Orders', value: 12, clickable: true });
        const handler = jest.fn();
        element.addEventListener('select', handler);
        const button = find(element, 'button');
        expect(button.getAttribute('type')).toBe('button');
        expect(button.getAttribute('aria-label')).toBe('Orders: 12');
        button.click();
        expect(handler).toHaveBeenCalledTimes(1);
    });


    it('names the delta with the action, and leaves out what is missing', () => {
        const name = (props) => find(mount({ clickable: true, ...props }), 'button').getAttribute('aria-label');
        expect(name({ label: 'Orders', value: 12, delta: '3', deltaDirection: 'up' })).toBe('Orders: 12, c.Kilim_Up 3');
        document.body.innerHTML = '';
        expect(name({ label: 'Orders', delta: '3' })).toBe('Orders, 3');
        document.body.innerHTML = '';
        expect(name({ value: 0 })).toBe('0');
    });

    it('does not link an unsafe href', () => {
        const element = mount({ label: 'Orders', value: 12, href: 'javascript:alert(1)' });
        expect(find(element, 'a')).toBeNull();
    });

    it('draws a share bar with the note, and says the note with the action', () => {
        const element = mount({
            label: 'High',
            value: 2,
            clickable: true,
            note: 'of 5 open',
            segments: [{ value: 2, tone: 'warning' }, { value: 3, tone: 'muted' }]
        });
        const parts = element.shadowRoot.querySelectorAll('.kilim-part');
        expect([...parts].map((part) => part.style.flexGrow)).toEqual(['0.4', '0.6']);
        expect(parts[0].classList).toContain('kilim-warning');
        expect(find(element, '.kilim-note').textContent).toBe('of 5 open');
        expect(find(element, 'button').getAttribute('aria-label')).toBe('High: 2, of 5 open');
    });

    it('keeps an empty bar when every part is zero', () => {
        const element = mount({ label: 'Won', value: 0, segments: [{ value: 0 }] });
        expect(find(element, '.kilim-bar')).not.toBeNull();
        expect(find(element, '.kilim-part')).toBeNull();
    });
});

describe('c-kilim-stat-tile trend', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('draws a mark in its tone and a trend as decoration', () => {
        const element = mount({ label: 'Revenue', value: 10, mark: '₺', tone: 'teal', trend: [5, 10, 'x'] });
        expect(find(element, '.kilim-symbol').textContent).toBe('₺');
        expect(find(element, '.kilim-symbol').classList).toContain('kilim-tone-teal');
        expect(find(element, '.kilim-symbol').getAttribute('aria-hidden')).toBe('true');
        const bars = [...element.shadowRoot.querySelectorAll('.kilim-spark span')];
        expect(bars.map((bar) => bar.getAttribute('style'))).toEqual(['height: 50%', 'height: 100%', 'height: 0%']);
        expect(find(element, '.kilim-spark').getAttribute('aria-hidden')).toBe('true');
    });

    it('colours a delta only when asked to', () => {
        const plain = mount({ label: 'Cases', value: 3, delta: '2', deltaDirection: 'up' });
        expect(find(plain, '.kilim-delta').className).toBe('kilim-delta');
        const good = mount({ label: 'Sales', value: 3, delta: '2', deltaDirection: 'up', deltaVariant: 'success' });
        expect(find(good, '.kilim-delta').classList).toContain('kilim-tone-green');
    });

    it('has no mark or trend unless given', () => {
        const element = mount({ label: 'Cases', value: 3, trend: [] });
        expect(find(element, '.kilim-symbol')).toBeNull();
        expect(find(element, '.kilim-spark')).toBeNull();
    });
});
