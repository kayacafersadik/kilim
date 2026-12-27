import { createElement } from 'lwc';
import KilimDataList from 'c/kilimDataList';

jest.mock('@salesforce/label/c.Kilim_SelectRow', () => ({ default: 'Select {0}' }), { virtual: true });

const COLUMNS = [
    { key: 'name', label: 'Name' },
    { key: 'amount', label: 'Amount', type: 'number' },
    { key: 'due', label: 'Due', type: 'date' },
    { key: 'status', label: 'Status', type: 'badge', variants: { Paid: 'success' } }
];
const ROWS = [
    { id: 1, name: 'INV-10', amount: 900, due: '2026-03-01', status: 'Paid' },
    { id: 2, name: 'INV-9', amount: 1200, due: '2025-12-31', status: 'Open' },
    { id: 3, name: 'INV-11', amount: null, due: '', status: '' }
];

function mount(props) {
    const element = createElement('c-kilim-data-list', { is: KilimDataList });
    Object.assign(element, { columns: COLUMNS, rows: ROWS, ...props });
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const findAll = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const order = (element) => findAll(element, 'tbody tr').map((row) => row.dataset.key);
const header = (element, key) => find(element, `button.sort[data-key="${key}"]`);
const check = (box, checked) => {
    box.checked = checked;
    box.dispatchEvent(new CustomEvent('change'));
};

describe('c-kilim-data-list', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('formats numbers and dates, and shows badge columns as badges', () => {
        const element = mount();
        const cells = findAll(element, 'tbody tr')[1].querySelectorAll('td');
        expect(cells[1].querySelector('.text').textContent).toBe('1,200');
        expect(cells[2].querySelector('.text').textContent).toBe('Dec 31, 2025');
        expect(cells[3].querySelector('c-kilim-badge').label).toBe('Open');
        expect(findAll(element, 'c-kilim-badge').map((badge) => badge.variant)).toEqual(['success', undefined]);
    });

    it.each([
        ['name', ['2', '1', '3'], ['3', '1', '2']],
        ['amount', ['1', '2', '3'], ['2', '1', '3']],
        ['due', ['2', '1', '3'], ['1', '2', '3']]
    ])('sorts by %s both ways, blanks last, without changing the rows', async (key, ascending, descending) => {
        const rows = ROWS.map((row) => ({ ...row }));
        const element = mount({ rows });
        header(element, key).click();
        await Promise.resolve();
        expect(order(element)).toEqual(ascending);
        expect(header(element, key).parentNode.getAttribute('aria-sort')).toBe('ascending');
        header(element, key).click();
        await Promise.resolve();
        expect(order(element)).toEqual(descending);
        expect(header(element, key).parentNode.getAttribute('aria-sort')).toBe('descending');
        expect(rows).toEqual(ROWS);
    });

    it('opens a row only when clickable, from the row or its button', () => {
        const plain = mount();
        const none = jest.fn();
        plain.addEventListener('rowclick', none);
        find(plain, 'tbody tr').click();
        expect(none).not.toHaveBeenCalled();
        expect(find(plain, 'button.open')).toBeNull();

        const element = mount({ clickable: true });
        const handler = jest.fn();
        element.addEventListener('rowclick', (event) => handler(event.detail));
        find(element, 'button.open').click();
        expect(handler).toHaveBeenCalledTimes(1);
        expect(handler).toHaveBeenLastCalledWith({ key: 1, row: ROWS[0] });
        findAll(element, 'tbody tr')[1].querySelectorAll('td')[1].click();
        expect(handler).toHaveBeenLastCalledWith({ key: 2, row: ROWS[1] });
    });

    it('selects rows and all rows without opening them', async () => {
        const element = mount({ selectable: true, clickable: true });
        const selection = jest.fn();
        const opened = jest.fn();
        element.addEventListener('selectionchange', (event) => selection(event.detail.selectedKeys));
        element.addEventListener('rowclick', opened);
        const box = find(element, 'tbody input');
        expect(box.parentNode.textContent.trim()).toBe('Select INV-10');
        box.click();
        expect(selection).toHaveBeenLastCalledWith([1]);
        expect(opened).not.toHaveBeenCalled();
        await Promise.resolve();
        expect(find(element, 'input.all').indeterminate).toBe(true);

        check(find(element, 'input.all'), true);
        expect(selection).toHaveBeenLastCalledWith([1, 2, 3]);
        await Promise.resolve();
        expect(findAll(element, 'tbody input').every((input) => input.checked)).toBe(true);
        expect(find(element, 'input.all').indeterminate).toBe(false);

        check(find(element, 'input.all'), false);
        expect(selection).toHaveBeenLastCalledWith([]);
    });

    it('keeps the selection on the same record when sorted, and drops removed records', async () => {
        const element = mount({ selectable: true, selectedKeys: [2, 99] });
        expect(element.selectedKeys).toEqual([2]);
        header(element, 'amount').click();
        await Promise.resolve();
        expect(find(element, 'input[data-key="2"]').checked).toBe(true);
        expect(find(element, 'input[data-key="1"]').checked).toBe(false);
    });

    it('shows the empty state without rows', () => {
        const element = mount({ rows: [], emptyText: 'Invoices appear here.' });
        expect(find(element, 'table')).toBeNull();
        const empty = find(element, 'c-kilim-empty-state');
        expect(empty.title).toBe('c.Kilim_NoRecords');
        expect(empty.text).toBe('Invoices appear here.');
    });
});
