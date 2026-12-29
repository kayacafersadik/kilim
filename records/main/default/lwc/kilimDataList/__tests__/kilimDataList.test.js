import { createElement } from 'lwc';
import KilimDataList from 'c/kilimDataList';

jest.mock('@salesforce/label/c.Kilim_OpenRow', () => ({ default: 'Open {0}' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_SelectRow', () => ({ default: 'Select {0}' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_EditCell', () => ({ default: 'Edit {0}: {1}' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_UndoCell', () => ({ default: 'Undo {0}, was {1}' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_RowActions', () => ({ default: 'Row actions' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_SortBy', () => ({ default: 'Sort by' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_SortDirection', () => ({ default: 'Change sort direction' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_Changed', () => ({ default: 'Changed' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_New', () => ({ default: 'New' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_NewRecord', () => ({ default: 'New record' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ToFix', () => ({ default: '{0} to fix' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_RecordNotSaved', () => ({ default: 'Not saved' }), { virtual: true });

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
const order = (element) => findAll(element, 'tbody tr[data-key]').map((row) => row.dataset.key);
const header = (element, key) => find(element, `button.kilim-sort[data-key="${key}"]`);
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
        expect(cells[1].querySelector('.kilim-text').textContent).toBe('1,200');
        expect(cells[2].querySelector('.kilim-text').textContent).toBe('Dec 31, 2025');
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
        expect(find(plain, 'button.kilim-open')).toBeNull();

        const element = mount({ clickable: true });
        const handler = jest.fn();
        element.addEventListener('rowclick', (event) => handler(event.detail));
        find(element, 'button.kilim-open').click();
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
        expect(find(element, 'input.kilim-all').indeterminate).toBe(true);

        check(find(element, 'input.kilim-all'), true);
        expect(selection).toHaveBeenLastCalledWith([1, 2, 3]);
        await Promise.resolve();
        expect(findAll(element, 'tbody input').every((input) => input.checked)).toBe(true);
        expect(find(element, 'input.kilim-all').indeterminate).toBe(false);

        check(find(element, 'input.kilim-all'), false);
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


    it('keys rows by Id, then by position, when the key field is missing', () => {
        const element = mount({ selectable: true, rows: [{ Id: 'x1', name: 'A' }, { name: 'B' }, { name: 'C' }] });
        expect(order(element)).toEqual(['x1', '1', '2']);
        const handler = jest.fn();
        element.addEventListener('selectionchange', (event) => handler(event.detail.selectedKeys));
        find(element, 'input[data-key="2"]').click();
        expect(handler).toHaveBeenLastCalledWith([2]);
    });

    it('forgets a selection by position when the rows change', async () => {
        const element = mount({ selectable: true, rows: [{ name: 'A' }, { name: 'B' }] });
        find(element, 'input[data-key="0"]').click();
        element.rows = [{ name: 'B' }];
        await Promise.resolve();
        expect(element.selectedKeys).toEqual([]);
    });

    it('keeps the selection of hidden rows through both kinds of selecting', async () => {
        const element = mount({ selectable: true, rows: ROWS });
        let detail;
        element.addEventListener('selectionchange', (event) => (detail = event.detail));
        find(element, 'input[data-key="1"]').click();
        element.rows = ROWS.slice(1);
        await Promise.resolve();
        expect(element.selectedKeys).toEqual([]);

        find(element, 'input[data-key="2"]').click();
        expect(detail).toEqual({ selectedKeys: [2], keptKeys: ['1', '2'] });
        check(find(element, 'input.kilim-all'), true);
        expect(detail).toEqual({ selectedKeys: [2, 3], keptKeys: ['1', '2', '3'] });
        check(find(element, 'input.kilim-all'), false);
        expect(detail).toEqual({ selectedKeys: [], keptKeys: ['1'] });
    });

    it('reads, shows and sorts dates given as epoch milliseconds', async () => {
        const rows = [
            { id: 'late', due: Date.UTC(2026, 2, 1, 12) },
            { id: 'early', due: Date.UTC(2025, 0, 5, 12) },
            { id: 'iso', due: '2025-06-01' }
        ];
        const element = mount({ columns: [{ key: 'due', label: 'Due', type: 'date' }], rows });
        expect(findAll(element, 'tbody .kilim-text')[0].textContent).toBe('Mar 1, 2026');
        header(element, 'due').click();
        await Promise.resolve();
        expect(order(element)).toEqual(['early', 'iso', 'late']);
    });

    it('does not show a very small number as zero', () => {
        const element = mount({ columns: [{ key: 'n', label: 'N', type: 'number' }], rows: [{ id: 1, n: 0.0004 }] });
        expect(find(element, 'tbody .kilim-text').textContent).toBe('0.0004');
    });

    it.each([
        ['a badge', [{ key: 'status', label: 'Status', type: 'badge' }], { id: 7, status: 'Paid' }, null],
        ['blank', [{ key: 'name', label: 'Name' }, { key: 'ref', label: 'Ref' }], { id: 7, name: '', ref: 'R-1' }, 'Open R-1']
    ])('has a button to open a row whose first cell is %s', (kind, columns, row, name) => {
        const element = mount({ clickable: true, columns, rows: [row] });
        const handler = jest.fn();
        element.addEventListener('rowclick', handler);
        const button = find(element, 'tbody button.kilim-open');
        expect(button.getAttribute('aria-label')).toBe(name);
        button.click();
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('draws a bar against the largest number only when the column asks', () => {
        expect(find(mount(), '.kilim-bar')).toBeNull();
        const element = mount({ columns: [COLUMNS[0], { ...COLUMNS[1], bar: true }] });
        expect(findAll(element, '.kilim-bar').map((bar) => bar.style.width)).toEqual(['75%', '100%']);
    });

    const STATE = {
        key: 'status',
        label: 'Status',
        type: 'badge',
        variants: { Paid: 'success' },
        options: [{ value: 'Open', label: 'Still open' }, { value: 'Paid', label: 'Paid' }],
        fill: true,
        summary: true
    };

    it('fills a cell with a picker and reports the choice without opening the row', () => {
        const element = mount({ columns: [COLUMNS[0], STATE], clickable: true });
        const changes = [];
        const opened = jest.fn();
        element.addEventListener('cellchange', (event) => changes.push(event.detail));
        element.addEventListener('rowclick', opened);
        const select = findAll(element, 'tbody select')[1];
        expect(select.value).toBe('Open');
        select.click();
        select.value = 'Paid';
        select.dispatchEvent(new CustomEvent('change'));
        expect(changes).toEqual([expect.objectContaining({ key: 2, field: 'status', value: 'Paid' })]);
        expect(opened).not.toHaveBeenCalled();
    });

    it('puts the choice back when the change is refused', () => {
        const element = mount({ columns: [COLUMNS[0], STATE] });
        element.addEventListener('cellchange', (event) => event.preventDefault());
        const select = findAll(element, 'tbody select')[1];
        select.value = 'Paid';
        select.dispatchEvent(new CustomEvent('change'));
        expect(select.value).toBe('Open');
    });

    it('sums number columns, shows the share of badge values and can have a stripe', () => {
        const element = mount({ columns: [COLUMNS[0], { ...COLUMNS[1], summary: true }, STATE], tone: 'green' });
        expect(find(element, 'tfoot .kilim-total').textContent).toBe('2,100');
        expect(find(element, 'tfoot .kilim-sr-only').textContent).toBe('Paid 1, Still open 1');
        expect(find(element, '.kilim-frame').classList).toContain('kilim-tone-green');
    });

    describe('editable cells', () => {
        const EDIT = [
            { key: 'name', label: 'Name', editable: true },
            { key: 'amount', label: 'Amount', type: 'number', editable: true },
            { key: 'due', label: 'Due', type: 'date', editable: true },
            { key: 'done', label: 'Done', type: 'checkbox', editable: true },
            { key: 'stage', label: 'Stage', type: 'picklist', editable: true, options: [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }] },
            { key: 'note', label: 'Note', editable: true, multiline: true }
        ];
        const RECORD = { id: 'r1', name: 'One', amount: 5, due: '2026-03-01', done: false, stage: 'a', note: 'x\ny' };
        const control = (element, field) => find(element, `[data-field="${field}"]`);
        const change = (node, value) => {
            node[node.type === 'checkbox' ? 'checked' : 'value'] = value;
            node.dispatchEvent(new CustomEvent('change'));
        };
        function edit(rows = [RECORD], props = {}) {
            const element = mount({ columns: EDIT, rows, ...props });
            const changes = [];
            element.addEventListener('cellchange', (event) => changes.push(event.detail));
            return { element, changes };
        }

        it('makes a text field wide enough for its value, within limits', () => {
            const long = { ...RECORD, id: 'r2', name: 'elif.yilmaz@example.com' };
            const { element } = edit([RECORD, long, { ...RECORD, id: 'r3', name: 'x'.repeat(80) }]);
            const widths = findAll(element, 'input[data-field="name"]').map((input) => input.getAttribute('style'));
            expect(widths).toEqual(['--kilim-field: 8ch;', '--kilim-field: 26ch;', '--kilim-field: 32ch;']);
        });

        it('shows a control for each kind of value, named after the column and row', () => {
            const { element } = edit();
            expect(EDIT.map(({ key }) => control(element, key).tagName + ':' + control(element, key).type)).toEqual([
                'INPUT:text',
                'INPUT:number',
                'INPUT:date',
                'INPUT:checkbox',
                'SELECT:select-one',
                'TEXTAREA:textarea'
            ]);
            expect(EDIT.map(({ key }) => control(element, key).value)).toEqual(['One', '5', '2026-03-01', 'on', 'a', 'x\ny']);
            expect(control(element, 'done').checked).toBe(false);
            expect(control(element, 'amount').getAttribute('aria-label')).toBe('Amount, One');
        });

        it.each([
            ['name', 'Two', 'Two'],
            ['name', '', null],
            ['amount', '7.5', 7.5],
            ['amount', '', null],
            ['due', '2026-04-05', '2026-04-05'],
            ['done', true, true],
            ['stage', 'b', 'b'],
            ['stage', '', null]
        ])('reports a change of %s to %p as %p', (field, typed, value) => {
            const { element, changes } = edit();
            change(control(element, field), typed);
            expect(changes).toEqual([{ key: 'r1', field, value, row: RECORD }]);
        });

        it('puts the old value back when the change is refused', () => {
            const { element } = edit();
            element.addEventListener('cellchange', (event) => event.preventDefault());
            change(control(element, 'name'), 'Two');
            change(control(element, 'done'), true);
            change(control(element, 'stage'), 'b');
            expect(control(element, 'name').value).toBe('One');
            expect(control(element, 'done').checked).toBe(false);
            expect(control(element, 'stage').value).toBe('a');
        });

        it('shows what the caller passes back', async () => {
            const { element } = edit();
            element.rows = [{ ...RECORD, name: 'Two', done: true, stage: 'b' }];
            await Promise.resolve();
            expect(control(element, 'name').value).toBe('Two');
            expect(control(element, 'done').checked).toBe(true);
            expect(control(element, 'stage').value).toBe('b');
        });

        it('offers no value and keeps one that is not in the list', () => {
            const { element } = edit([{ ...RECORD, stage: 'old' }]);
            expect(control(element, 'stage').value).toBe('old');
            expect([...control(element, 'stage').options].map((option) => option.textContent)).toEqual(['—', 'old', 'Alpha', 'Beta']);
        });

        it('does not open the row from a control', () => {
            const { element } = edit([RECORD], { clickable: true });
            const opened = jest.fn();
            element.addEventListener('rowclick', opened);
            control(element, 'amount').click();
            control(element, 'note').click();
            expect(opened).not.toHaveBeenCalled();
            // The first cell stays the button that opens the row.
            expect(control(element, 'name')).toBeNull();
        });

        it('shows a read-only checkbox, picklist label and date with time', () => {
            const element = mount({
                columns: [
                    { key: 'done', label: 'Done', type: 'checkbox' },
                    { key: 'stage', label: 'Stage', type: 'picklist', options: [{ value: 'a', label: 'Alpha' }] },
                    { key: 'at', label: 'At', type: 'datetime' }
                ],
                rows: [{ id: 1, done: true, stage: 'a', at: '2026-03-01T12:30:00.000Z' }]
            });
            const box = find(element, 'tbody input');
            expect([box.type, box.checked, box.disabled]).toEqual(['checkbox', true, true]);
            expect(box.getAttribute('aria-label')).toBe('Done, true');
            const texts = findAll(element, 'tbody .kilim-text').map((node) => node.textContent);
            expect(texts[0]).toBe('Alpha');
            expect(texts[1]).toContain('Mar 1, 2026');
            expect(texts[1]).toMatch(/\d:30/);
        });
    });

    describe('marks', () => {
        const editable = [
            { key: 'name', label: 'Name', editable: true },
            { key: 'amount', label: 'Amount', type: 'number', editable: true }
        ];
        const rowAt = (element, key) => find(element, `tbody tr[data-key="${key}"]`);
        const listen = (element) => {
            const events = [];
            element.addEventListener('rowaction', (event) => events.push(event.detail));
            return events;
        };

        it('adds nothing to the table without marks', () => {
            const element = mount({ columns: editable });
            expect(findAll(element, 'thead th')).toHaveLength(2);
            expect(findAll(element, 'tbody tr')).toHaveLength(3);
            expect(find(element, '.kilim-was')).toBeNull();
        });

        it('shows the saved value of a changed cell and asks to restore that cell', () => {
            const element = mount({
                columns: editable,
                marks: { 1: { state: 'changed', was: { amount: 750 } } }
            });
            const events = listen(element);
            expect(rowAt(element, '1').classList).toContain('kilim-changed');
            const was = rowAt(element, '1').querySelectorAll('.kilim-was');
            expect(was).toHaveLength(1);
            expect(was[0].querySelector('s').textContent).toBe('750');
            expect(was[0].getAttribute('aria-label')).toBe('Undo Amount, INV-10, was 750');
            was[0].click();
            expect(events).toEqual([{ key: 1, name: 'revert', field: 'amount' }]);
        });

        it('strikes a deleted row and takes its controls away', () => {
            const element = mount({ columns: editable, marks: { 2: { state: 'deleted' } } });
            expect(rowAt(element, '2').classList).toContain('kilim-deleted');
            expect(rowAt(element, '2').querySelectorAll('input, select, textarea')).toHaveLength(0);
            expect(rowAt(element, '1').querySelectorAll('input')).toHaveLength(2);
        });

        it('offers the row actions and the row message', () => {
            const element = mount({
                columns: editable,
                marks: {
                    1: { actions: [{ name: 'delete', label: 'Delete' }] },
                    2: { state: 'deleted', message: 'Has a case.', actions: [{ name: 'undo', label: 'Undo' }] }
                }
            });
            const events = listen(element);
            expect(findAll(element, 'thead th')).toHaveLength(3);
            expect(findAll(element, 'thead th')[2].textContent).toBe('Row actions');
            const button = rowAt(element, '1').querySelector('button.kilim-action');
            expect(button.textContent).toBe('Delete');
            expect(button.getAttribute('aria-label')).toBe('Delete, INV-10');
            button.click();
            rowAt(element, '2').querySelector('button.kilim-action').click();
            expect(events).toEqual([
                { key: 1, name: 'delete' },
                { key: 2, name: 'undo' }
            ]);
            const message = find(element, 'tr.kilim-message td');
            expect(message.textContent).toBe('Has a case.');
            expect(message.getAttribute('colspan')).toBe('3');
        });

        const added = {
            columns: [
                { key: 'name', label: 'Name', createable: true, required: true },
                { key: 'amount', label: 'Amount', type: 'number', editable: true, createable: false }
            ],
            rows: [{ id: 'new-1' }, ...ROWS],
            marks: {
                'new-1': {
                    state: 'added',
                    extra: [
                        { key: 'stage', label: 'Stage', type: 'picklist', createable: true, required: true,
                          options: [{ label: 'Open', value: 'open' }] }
                    ]
                }
            }
        };

        it('gives a new row controls for what can be set on create, and keeps it on top', async () => {
            const element = mount(added);
            const row = rowAt(element, 'new-1');
            expect(row.classList).toContain('kilim-added');
            const inputs = row.querySelectorAll('input');
            expect(inputs).toHaveLength(1);
            expect(inputs[0].getAttribute('aria-required')).toBe('true');
            find(element, 'button.kilim-sort[data-key="name"]').click();
            await Promise.resolve();
            expect(order(element)[0]).toBe('new-1');
        });

        it('asks for the extra fields under the row and reports them like a cell', () => {
            const element = mount(added);
            const changes = [];
            element.addEventListener('cellchange', (event) => changes.push(event.detail));
            const extra = find(element, 'tr.kilim-extra');
            expect(extra.querySelector('label span').textContent).toBe('Stage');
            const select = extra.querySelector('select');
            expect(select.getAttribute('aria-required')).toBe('true');
            select.value = 'open';
            select.dispatchEvent(new CustomEvent('change'));
            expect(changes).toEqual([{ key: 'new-1', field: 'stage', value: 'open', row: { id: 'new-1' } }]);
        });
    });

    describe('click to edit', () => {
        const columns = [
            { key: 'name', label: 'Name', editable: true },
            { key: 'amount', label: 'Amount', type: 'number', editable: true },
            { key: 'done', label: 'Done', type: 'checkbox', editable: true }
        ];
        const cellsOf = (element, key) => find(element, `tbody tr[data-key="${key}"]`).querySelectorAll('td');
        const press = (node, key) => node.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
        async function open(element) {
            const button = cellsOf(element, '1')[1].querySelector('button.kilim-cell');
            button.click();
            await Promise.resolve();
            return cellsOf(element, '1')[1].querySelector('input');
        }

        it('shows the value as a button and opens its control focused', async () => {
            const element = mount({ columns, editMode: 'click' });
            const cell = cellsOf(element, '1')[1];
            expect(cell.querySelector('input')).toBeNull();
            expect(cell.querySelector('button.kilim-cell').textContent).toBe('900');
            expect(cell.querySelector('button.kilim-cell').getAttribute('aria-label')).toBe('Edit Amount, INV-10: 900');
            expect(cellsOf(element, '3')[1].querySelector('button.kilim-cell').textContent).toBe('—');
            expect(cellsOf(element, '1')[2].querySelector('input[type="checkbox"]')).not.toBeNull();

            const input = await open(element);
            expect(input.value).toBe('900');
            expect(element.shadowRoot.activeElement).toBe(input);
        });

        it.each(['Enter', 'Escape'])('closes on %s and puts the focus back on the cell', async (key) => {
            const element = mount({ columns, editMode: 'click' });
            const changes = [];
            element.addEventListener('cellchange', (event) => changes.push(event.detail.value));
            const input = await open(element);
            if (key === 'Enter') {
                input.value = '950';
                input.dispatchEvent(new CustomEvent('change'));
            }
            press(input, key);
            await Promise.resolve();
            const button = cellsOf(element, '1')[1].querySelector('button.kilim-cell');
            expect(element.shadowRoot.activeElement).toBe(button);
            expect(changes).toEqual(key === 'Enter' ? [950] : []);
        });

        it('closes when the focus leaves, and keeps new rows open', async () => {
            const element = mount({ columns, editMode: 'click', marks: { 2: { state: 'added' } } });
            expect(cellsOf(element, '2')[1].querySelector('button.kilim-cell')).toBeNull();
            const input = await open(element);
            input.dispatchEvent(new CustomEvent('blur'));
            await Promise.resolve();
            expect(cellsOf(element, '1')[1].querySelector('input')).toBeNull();
        });

        it('marks a changed cell', () => {
            const element = mount({ columns, editMode: 'click', marks: { 1: { state: 'changed', was: { amount: 1 } } } });
            expect(cellsOf(element, '1')[1].classList).toContain('kilim-dirty');
        });
    });

    describe('searched cells', () => {
        const columns = [
            { key: 'name', label: 'Name' },
            { key: 'boss', label: 'Boss', type: 'reference', picker: true, editable: true, createable: true }
        ];
        const rows = [
            { id: 1, name: 'Ada', boss: 'Bora' },
            { id: 2, name: 'Cem', boss: null }
        ];
        const cellOf = (element, key) => find(element, `tbody tr[data-key="${key}"]`).querySelectorAll('td')[1];

        it('asks its owner to edit instead of showing a control', () => {
            const element = mount({ columns, rows, editMode: 'click' });
            const asked = [];
            element.addEventListener('celledit', (event) => asked.push(event.detail));
            const button = cellOf(element, 1).querySelector('button.kilim-cell');
            expect(button.textContent).toBe('Bora');
            expect(button.getAttribute('aria-label')).toBe('Edit Boss, Ada: Bora');
            expect(cellOf(element, 2).querySelector('button.kilim-cell').textContent).toBe('—');
            button.click();
            expect(asked).toEqual([{ key: 1, field: 'boss', row: rows[0] }]);
            expect(cellOf(element, 1).querySelector('input')).toBeNull();
        });

        it('works on a new row and under it, and not on a deleted one', () => {
            const element = mount({
                columns,
                rows,
                marks: {
                    1: { state: 'deleted' },
                    2: { state: 'added', extra: [{ key: 'case', label: 'Case', type: 'reference', picker: true, createable: true }] }
                }
            });
            expect(cellOf(element, 1).querySelector('button')).toBeNull();
            expect(cellOf(element, 2).querySelector('button.kilim-cell')).not.toBeNull();
            const asked = [];
            element.addEventListener('celledit', (event) => asked.push(event.detail.field));
            find(element, 'tr.kilim-extra button.kilim-cell').click();
            expect(asked).toEqual(['case']);
        });

        it('gives the focus back to a cell when its owner asks', () => {
            const element = mount({ columns, rows });
            element.focusCell(1, 'boss');
            expect(element.shadowRoot.activeElement).toBe(cellOf(element, 1).querySelector('button.kilim-cell'));
        });
    });

    describe('focus after a row action', () => {
        const columns = [
            { key: 'name', label: 'Name', editable: true },
            { key: 'done', label: 'Done', type: 'checkbox', editable: true }
        ];
        const rows = [{ id: 1, name: 'Ada', done: true }];
        const marksAfter = async (element, button, marks) => {
            element.addEventListener('rowaction', () => (element.marks = marks));
            button.click();
            await Promise.resolve();
        };
        const act = (name) => ({ actions: [{ name, label: name }] });
        const rowButton = (element) => find(element, 'tbody tr[data-key="1"] button.kilim-action');

        it.each([
            ['delete', { state: 'deleted', ...act('undo') }],
            ['undo', act('delete')]
        ])('lands on the button that replaces %s', async (name, mark) => {
            const element = mount({ columns, rows, editMode: 'click', marks: { 1: act(name) } });
            await marksAfter(element, rowButton(element), { 1: mark });
            expect(element.shadowRoot.activeElement).toBe(rowButton(element));
        });

        it('forgets about the focus when the action changes nothing', async () => {
            const element = mount({ columns, rows, editMode: 'click', marks: { 1: act('delete') } });
            rowButton(element).click();
            await Promise.resolve();
            element.marks = { 1: { state: 'deleted', ...act('undo') } };
            await Promise.resolve();
            expect(element.shadowRoot.activeElement).toBeNull();
        });

        it('lands on the first cell of the row when no action is left', async () => {
            const element = mount({ columns, rows, editMode: 'click', marks: { 1: { state: 'changed', ...act('undo') } } });
            await marksAfter(element, rowButton(element), {});
            expect(element.shadowRoot.activeElement).toBe(find(element, 'tbody button.kilim-cell'));
        });

        it.each([
            ['name', 'button.kilim-cell'],
            ['done', 'input.kilim-check']
        ])('lands on the restored %s cell', async (field, selector) => {
            const marks = { 1: { state: 'changed', was: { name: 'Bora', done: false }, ...act('undo') } };
            const element = mount({ columns, rows, editMode: 'click', marks });
            await marksAfter(element, find(element, `button.kilim-was[data-field="${field}"]`), {});
            expect(element.shadowRoot.activeElement).toBe(find(element, `tbody ${selector}[data-field="${field}"]`));
        });
    });

    it('says a saved checkbox value in words', () => {
        const element = mount({
            columns: [{ key: 'done', label: 'Done', type: 'checkbox', editable: true }],
            rows: [{ id: 1, done: true }, { id: 2, done: false }],
            marks: { 1: { state: 'changed', was: { done: false } }, 2: { state: 'changed', was: { done: true } } }
        });
        expect(findAll(element, 'button.kilim-was s').map((node) => node.textContent)).toEqual([
            'c.Kilim_Unchecked',
            'c.Kilim_Checked'
        ]);
    });

    describe('toned cells', () => {
        const columns = [
            { key: 'name', label: 'Name', tones: { Ada: 'plum' } },
            { key: 'status', label: 'Status', editable: true, tones: { Paid: 'green', '0': 'stone' } },
            { key: 'done', label: 'Done', type: 'checkbox', tones: { false: 'madder' } }
        ];
        const rows = [
            { id: 1, name: 'Ada', status: 'Paid', done: false },
            { id: 2, name: 'Bora', status: 0, done: true },
            { id: 3, name: 'constructor', status: null }
        ];
        const tonesOf = (element, key) =>
            [...find(element, `tbody tr[data-key="${key}"]`).querySelectorAll('td[role="cell"]')].map(
                (cell) => [...cell.classList].find((name) => name.startsWith('kilim-tone-'))?.slice('kilim-tone-'.length) || ''
            );

        it('fills the cells whose value has a tone, editable or not', () => {
            const element = mount({ columns, rows });
            expect(tonesOf(element, 1)).toEqual(['plum', 'green', 'madder']);
            expect(tonesOf(element, 2)).toEqual(['', 'stone', '']);
            expect(tonesOf(element, 3)).toEqual(['', '', '']);
            expect(findAll(element, 'td.kilim-toned')).toHaveLength(4);
        });

        it('follows a new value', async () => {
            const element = mount({ columns, rows });
            element.rows = [{ ...rows[0], status: 'Open' }];
            await Promise.resolve();
            expect(tonesOf(element, 1)).toEqual(['plum', '', 'madder']);
        });
    });
});

describe('c-kilim-data-list: imported values', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });
    const columns = [
        { key: 'name', label: 'Name', type: 'text', editable: true, createable: true },
        { key: 'amount', label: 'Amount', type: 'number', editable: true, createable: true },
        { key: 'due', label: 'Due', type: 'date', editable: true, createable: true }
    ];
    const rows = [{ id: 'new-1', name: 'Ada', amount: '1,5x', due: 'soon' }];
    const marks = {
        'new-1': {
            state: 'added',
            issues: {
                amount: { message: 'Not a number', asTyped: true },
                due: { message: 'Not a date', asTyped: true },
                name: { message: 'Check this', actions: [{ name: 'use', label: 'Use Adam' }] }
            }
        }
    };
    const settle = () => Promise.resolve();
    const listen = (element, name) => {
        const details = [];
        element.addEventListener(name, (event) => details.push(event.detail));
        return details;
    };

    it('shows no heading control and no issue unless it is given them', async () => {
        const element = mount({ columns: COLUMNS });
        await settle();
        expect(find(element, 'thead select')).toBeNull();
        expect(find(element, '.kilim-issue')).toBeNull();
    });

    it('offers a choice in a heading that has a source, and says what was chosen', async () => {
        const source = { label: 'Column for Name', value: 'Surname', options: [{ label: 'None', value: '' }, { label: 'Surname', value: 'Surname' }] };
        const element = mount({ columns: [{ ...columns[0], source }, columns[1]], rows, marks: {} });
        await settle();
        const selects = findAll(element, 'thead select');
        expect(selects).toHaveLength(1);
        expect(selects[0].getAttribute('aria-label')).toBe('Column for Name');
        expect([...selects[0].options].map((option) => [option.value, option.selected])).toEqual([
            ['', false],
            ['Surname', true]
        ]);
        const chosen = listen(element, 'sourcechange');
        const sorted = header(element, 'name').closest('th').getAttribute('aria-sort');
        selects[0].value = '';
        selects[0].dispatchEvent(new CustomEvent('change', { bubbles: true }));
        expect(chosen).toEqual([{ key: 'name', value: '' }]);
        expect(header(element, 'name').closest('th').getAttribute('aria-sort')).toBe(sorted);
    });

    it('marks a cell with its reason, and keeps what was typed where the control could not hold it', async () => {
        const element = mount({ columns, rows, marks });
        await settle();
        expect(findAll(element, '.kilim-issue span').map((node) => node.textContent)).toEqual(['Check this', 'Not a number', 'Not a date']);
        const amount = find(element, 'input[data-field="amount"]');
        expect([amount.type, amount.value]).toEqual(['text', '1,5x']);
        expect(find(element, 'input[data-field="due"]').type).toBe('text');
        expect(find(element, 'input[data-field="name"]').closest('td').classList).toContain('kilim-issue-cell');

        const changes = listen(element, 'cellchange');
        amount.value = '1,5';
        amount.dispatchEvent(new CustomEvent('change'));
        expect(changes.map((detail) => detail.value)).toEqual(['1,5']);
    });

    it('fires the action of an issue with its row and field', async () => {
        const element = mount({ columns, rows, marks });
        await settle();
        const actions = listen(element, 'rowaction');
        find(element, 'button.kilim-fix').click();
        expect(actions).toEqual([{ key: 'new-1', name: 'use', field: 'name' }]);
    });

    it('marks a field asked for under a new row', async () => {
        const extra = [{ key: 'code', label: 'Code', type: 'text', createable: true }];
        const element = mount({
            columns: [columns[0]],
            rows,
            marks: { 'new-1': { state: 'added', extra, issues: { code: { message: 'Required' } } } }
        });
        await settle();
        expect(find(element, '.kilim-extras .kilim-issue').textContent).toContain('Required');
    });

    it('brings a row into view and gives it the focus', async () => {
        const element = mount({ columns, rows: [...rows, { id: 'new-2', name: 'Bora' }], marks: { 'new-2': { state: 'added' } } });
        await settle();
        const row = find(element, 'tr[data-key="new-2"]');
        row.scrollIntoView = jest.fn();
        element.focusRow('new-2');
        expect(row.scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
        expect(element.shadowRoot.activeElement).toBe(row.querySelector('input'));
    });
});

describe('c-kilim-data-list cards', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });
    const rowOf = (element, key) => find(element, `tbody tr[data-key="${key}"]`);
    const chip = (element, key) => rowOf(element, key).querySelector('.kilim-chip')?.textContent;

    it('sorts from the choice and its direction button, for where the headings are not shown', async () => {
        const element = mount();
        const choice = find(element, 'select.kilim-sorter-key');
        expect([...choice.options].map((option) => option.textContent)).toEqual(['—', 'Name', 'Amount', 'Due', 'Status']);
        expect(find(element, 'button.kilim-sorter-way').disabled).toBe(true);
        choice.value = 'amount';
        choice.dispatchEvent(new CustomEvent('change'));
        await Promise.resolve();
        expect(order(element)).toEqual(['1', '2', '3']);
        find(element, 'button.kilim-sorter-way').click();
        await Promise.resolve();
        expect(order(element)).toEqual(['2', '1', '3']);
        expect(choice.value).toBe('amount');
    });

    it('has no sort choice for a single row', () => {
        expect(find(mount({ rows: [ROWS[0]] }), 'select.kilim-sorter-key')).toBeNull();
    });

    it('says the state of a record beside its title', () => {
        const element = mount({
            marks: {
                1: { state: 'changed' },
                2: { state: 'deleted', actions: [{ name: 'undo', label: 'Undo' }] }
            }
        });
        expect(chip(element, 1)).toBe('Changed');
        expect(rowOf(element, 1).querySelector('td .kilim-chip').closest('td').classList).toContain('kilim-title');
        expect(chip(element, 2)).toBeUndefined();
        expect(chip(element, 3)).toBeUndefined();
    });

    it('counts what is to fix, before saying a record was not saved', () => {
        const element = mount({
            marks: {
                1: { state: 'changed', message: 'Refused', issues: { name: { message: 'Bad' }, amount: { message: 'Bad' } } },
                2: { state: 'changed', message: 'Refused' }
            }
        });
        expect(chip(element, 1)).toBe('2 to fix');
        expect(chip(element, 2)).toBe('Not saved');
        expect(rowOf(element, 2).classList).toContain('kilim-joined');
        expect(rowOf(element, 3).classList).not.toContain('kilim-joined');
    });

    it('heads a new record with its own line, holding the state and its actions', () => {
        const element = mount({ marks: { 3: { state: 'added', actions: [{ name: 'undo', label: 'Undo' }] } } });
        const head = rowOf(element, 3).querySelector('td.kilim-actions');
        expect(head.querySelector('.kilim-new-title').textContent).toBe('New record');
        expect(head.querySelector('.kilim-chip').textContent).toBe('New');
        expect(rowOf(element, 3).querySelector('td.kilim-title')).toBeNull();
        expect(rowOf(element, 1).querySelector('td.kilim-actions .kilim-new-title')).toBeNull();
    });
});
