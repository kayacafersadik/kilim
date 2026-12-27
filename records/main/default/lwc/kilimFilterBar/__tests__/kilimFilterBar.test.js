import { createElement } from 'lwc';
import KilimFilterBar from 'c/kilimFilterBar';

jest.mock('@salesforce/label/c.Kilim_RemoveFilter', () => ({ default: 'Remove filter {0}' }), { virtual: true });

const FILTERS = [
    { name: 'status', label: 'Status', options: [{ label: 'Open', value: 'open' }, { label: 'Paid', value: 'paid' }] },
    { name: 'region', label: 'Region', options: [{ label: 'North', value: 'n' }] }
];

function mount(props) {
    const element = createElement('c-kilim-filter-bar', { is: KilimFilterBar });
    Object.assign(element, { filters: FILTERS, ...props });
    const changes = jest.fn();
    element.addEventListener('change', (event) => changes(event.detail));
    document.body.appendChild(element);
    return { element, changes };
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const findAll = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const choose = (element, name, value) => {
    const select = find(element, `select[data-name="${name}"]`);
    select.value = value;
    select.dispatchEvent(new CustomEvent('change'));
};

describe('c-kilim-filter-bar', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('shows no chips or clear button while nothing is chosen', () => {
        const { element } = mount();
        expect(findAll(element, 'select')).toHaveLength(2);
        expect(find(element, '.kilim-chip')).toBeNull();
        expect(find(element, '.kilim-clear')).toBeNull();
    });

    it('fires one change with the whole state for a search and for a select', async () => {
        const { element, changes } = mount();
        const input = find(element, 'input');
        input.value = 'acme';
        input.dispatchEvent(new CustomEvent('input'));
        expect(changes).toHaveBeenCalledTimes(1);
        expect(changes).toHaveBeenLastCalledWith({ search: 'acme', filters: { status: '', region: '' } });

        choose(element, 'status', 'paid');
        expect(changes).toHaveBeenCalledTimes(2);
        expect(changes).toHaveBeenLastCalledWith({ search: 'acme', filters: { status: 'paid', region: '' } });
        await Promise.resolve();
        expect(find(element, '.kilim-chip').textContent).toContain('Status: Paid');
        expect(find(element, '.kilim-chip').getAttribute('aria-label')).toBe('Remove filter Status: Paid');
    });

    it('does not let the native input event out', () => {
        const { element } = mount();
        const native = jest.fn();
        element.addEventListener('input', native);
        find(element, 'input').dispatchEvent(new CustomEvent('input', { bubbles: true, composed: true }));
        find(element, 'select').dispatchEvent(new CustomEvent('input', { bubbles: true, composed: true }));
        expect(native).not.toHaveBeenCalled();
    });

    it('removes one filter from its chip and keeps the focus in the bar', async () => {
        const { element, changes } = mount({ values: { status: 'open', region: 'n' } });
        expect(findAll(element, '.kilim-chip')).toHaveLength(2);
        find(element, '.kilim-chip').click();
        await Promise.resolve();
        expect(changes).toHaveBeenCalledTimes(1);
        expect(changes).toHaveBeenLastCalledWith({ search: '', filters: { status: '', region: 'n' } });
        expect(findAll(element, '.kilim-chip')).toHaveLength(1);
        expect(find(element, 'select[data-name="status"]').value).toBe('');
        expect(element.shadowRoot.activeElement).toBe(find(element, 'input'));
    });

    it('clears everything with one change, without touching the given values', async () => {
        const values = { status: 'open' };
        const { element, changes } = mount({ search: 'x', values });
        find(element, '.kilim-clear').click();
        await Promise.resolve();
        expect(changes).toHaveBeenCalledTimes(1);
        expect(changes).toHaveBeenLastCalledWith({ search: '', filters: { status: '', region: '' } });
        expect(find(element, 'input').value).toBe('');
        expect(find(element, 'select').value).toBe('');
        expect(find(element, '.kilim-clear')).toBeNull();
        expect(values).toEqual({ status: 'open' });
    });


    it('does not report a value that is no longer among the options', () => {
        const { element, changes } = mount({ values: { status: 'gone', region: 'n' } });
        const input = find(element, 'input');
        input.value = 'a';
        input.dispatchEvent(new CustomEvent('input'));
        expect(changes).toHaveBeenLastCalledWith({ search: 'a', filters: { status: '', region: 'n' } });
    });
});
