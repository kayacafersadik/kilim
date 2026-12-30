import { createElement } from 'lwc';
import KilimRelatedList from 'c/kilimRelatedList';
import getList from '@salesforce/apex/KilimRelatedListController.getList';
import saveRows from '@salesforce/apex/KilimRelatedListController.saveRows';
import { refreshApex } from '@salesforce/apex';
import { getRecord, notifyRecordUpdateAvailable } from 'lightning/uiRecordApi';

jest.mock(
    '@salesforce/apex/KilimRelatedListController.getList',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);
jest.mock('@salesforce/apex/KilimRelatedListController.saveRows', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex', () => ({ refreshApex: jest.fn(() => Promise.resolve()) }), { virtual: true });
jest.mock(
    'lightning/uiRecordApi',
    () => {
        const { createTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { getRecord: createTestWireAdapter(jest.fn()), notifyRecordUpdateAvailable: jest.fn(() => Promise.resolve()) };
    },
    { virtual: true }
);
jest.mock('@salesforce/label/c.Kilim_ListAddBlocked', () => ({ default: 'Blocked by {0}' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ListPickFor', () => ({ default: '{0} for {1}' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ListNoEdit', () => ({ default: 'You cannot edit {0}.' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ListTooMany', () => ({ default: 'At most {0}.' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ListTruncated', () => ({ default: 'Only {0}.' }), { virtual: true });

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const listing = (extra) => ({
    label: 'Contacts',
    canEdit: true,
    truncated: false,
    columns: [
        { key: 'LastName', label: 'Last name', type: 'text', editable: true },
        { key: 'Email', label: 'Email', type: 'text', editable: true }
    ],
    rows: [
        { id: 'c1', LastName: 'Ada', Email: 'ada@example.com' },
        { id: 'c2', LastName: 'Bora', Email: null }
    ],
    ...extra
});

function mount(props) {
    const element = createElement('c-kilim-related-list', { is: KilimRelatedList });
    Object.assign(element, {
        recordId: '001000000000001',
        childObject: 'Contact',
        relationshipField: 'AccountId',
        fields: ' LastName, Email ,',
        ...props
    });
    document.body.appendChild(element);
    return element;
}
async function loaded(data = listing(), props) {
    const element = mount(props);
    getList.emit(data);
    await flush();
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const findAll = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const table = (element) => find(element, 'c-kilim-data-list');
const button = (element, label) => findAll(element, 'lightning-button').find((node) => node.label === label);
const text = (element) => element.shadowRoot.textContent;
const trail = (element) =>
    findAll(element, '.kilim-seg').map((seg) => `${seg.querySelector('b').textContent} ${seg.querySelector('span').textContent}`);
const valueOf = (element, id, field) => table(element).rows.find((row) => row.id === id)[field];
async function edit(element, id, field, value) {
    const row = table(element).rows.find((item) => item.id === id);
    table(element).dispatchEvent(new CustomEvent('cellchange', { cancelable: true, detail: { key: id, field, value, row: { ...row } } }));
    await flush();
}
async function save(element) {
    button(element, 'c.Kilim_ListSave').click();
    await flush();
    await flush();
}

describe('c-kilim-related-list', () => {
    afterEach(() => {
        document.body.innerHTML = '';
        jest.clearAllMocks();
    });

    it('asks for the fields as a list and shows the rows under the object name', async () => {
        const element = await loaded(listing(), { maxRows: 25 });
        expect(getList.getLastConfig()).toEqual({
            recordId: '001000000000001',
            childObject: 'Contact',
            relationshipField: 'AccountId',
            fieldNames: ['LastName', 'Email'],
            maxRows: 25
        });
        expect(find(element, 'h2').textContent).toBe('Contacts');
        expect(table(element).columns).toEqual(listing().columns);
        expect(table(element).rows).toEqual(listing().rows);
        expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();
    });

    it('prefers its own title, and says when the list is cut short or read-only', async () => {
        const element = await loaded(listing({ canEdit: false, truncated: true }), { title: 'People' });
        expect(find(element, 'h2').textContent).toBe('People');
        expect(text(element)).toContain('You cannot edit Contacts.');
        expect(text(element)).toContain('Only 2.');
    });

    it('asks to be set up when the object or the lookup is missing', async () => {
        const element = mount({ childObject: undefined });
        await flush();
        expect(text(element)).toContain('c.Kilim_ListNotSetUp');
        expect(find(element, 'lightning-spinner')).toBeNull();
    });

    it('shows a spinner while loading and the message of a failed load', async () => {
        const element = mount();
        await flush();
        expect(find(element, 'lightning-spinner')).not.toBeNull();
        getList.error({ message: 'Contact has no field called Nope.' });
        await flush();
        expect(find(element, '[role="alert"]').textContent).toContain('no field called Nope');
        expect(table(element)).toBeNull();
    });

    it('keeps drafts and counts the changed rows; going back to the old value is no change', async () => {
        const element = await loaded();
        await edit(element, 'c1', 'LastName', 'Lovelace');
        await edit(element, 'c1', 'Email', 'l@example.com');
        expect(valueOf(element, 'c1', 'LastName')).toBe('Lovelace');
        expect(trail(element)).toEqual(['1 c.Kilim_ListChangedCount']);

        await edit(element, 'c1', 'LastName', 'Ada');
        await edit(element, 'c1', 'Email', 'ada@example.com');
        await edit(element, 'c2', 'Email', null);
        expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();
    });

    it('cancels every draft', async () => {
        const element = await loaded();
        await edit(element, 'c1', 'LastName', 'Lovelace');
        button(element, 'c.Kilim_ListCancel').click();
        await flush();
        expect(valueOf(element, 'c1', 'LastName')).toBe('Ada');
        expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();
        expect(saveRows).not.toHaveBeenCalled();
    });

    it('saves the changed values only, then reads the list again and tells the record page', async () => {
        saveRows.mockResolvedValue([{ id: 'c1', success: true }]);
        const element = await loaded();
        await edit(element, 'c1', 'LastName', 'Lovelace');
        await save(element);

        expect(saveRows).toHaveBeenCalledWith({
            recordId: '001000000000001',
            childObject: 'Contact',
            relationshipField: 'AccountId',
            changesJson: JSON.stringify([{ id: 'c1', values: { LastName: 'Lovelace' } }])
        });
        expect(refreshApex).toHaveBeenCalled();
        expect(notifyRecordUpdateAvailable).toHaveBeenCalledWith([{ recordId: 'c1' }, { recordId: '001000000000001' }]);
        expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();
    });

    it('keeps the draft of a failed row and puts the message on the row', async () => {
        saveRows.mockResolvedValue([
            { id: 'c1', success: true },
            { id: 'c2', success: false, message: 'Email: invalid email address' }
        ]);
        const element = await loaded();
        await edit(element, 'c1', 'LastName', 'Lovelace');
        await edit(element, 'c2', 'Email', 'nope');
        await save(element);

        expect(table(element).marks.c2.message).toBe('Email: invalid email address');
        expect(valueOf(element, 'c2', 'Email')).toBe('nope');
        expect(trail(element)).toEqual(['1 c.Kilim_ListChangedCount']);
        expect(refreshApex).toHaveBeenCalledTimes(1);

        // Editing the row again takes its message away.
        await edit(element, 'c2', 'Email', 'bora@example.com');
        expect(table(element).marks.c2.message).toBeUndefined();
    });

    it('does not read again when nothing was saved, and keeps drafts when the call fails', async () => {
        saveRows.mockResolvedValueOnce([{ id: 'c1', success: false, message: 'No.' }]).mockRejectedValueOnce({ body: { message: 'Gone.' } });
        const element = await loaded();
        await edit(element, 'c1', 'LastName', 'Lovelace');
        await save(element);
        expect(refreshApex).not.toHaveBeenCalled();
        expect(notifyRecordUpdateAvailable).not.toHaveBeenCalled();

        await save(element);
        expect(find(element, '[role="alert"]').textContent).toContain('Gone.');
        expect(valueOf(element, 'c1', 'LastName')).toBe('Lovelace');
        expect(button(element, 'c.Kilim_ListSave').disabled).toBe(false);
    });

    it('saves once at a time and keeps what was typed while saving', async () => {
        let finish;
        saveRows.mockReturnValue(new Promise((resolve) => (finish = resolve)));
        const element = await loaded();
        await edit(element, 'c1', 'LastName', 'Lovelace');
        await save(element);
        expect(button(element, 'c.Kilim_ListSave').disabled).toBe(true);
        expect(button(element, 'c.Kilim_ListCancel').disabled).toBe(true);
        await edit(element, 'c1', 'Email', 'later@example.com');
        finish([{ id: 'c1', success: true }]);
        await flush();
        await flush();

        expect(saveRows).toHaveBeenCalledTimes(1);
        expect(valueOf(element, 'c1', 'Email')).toBe('later@example.com');
        expect(trail(element)).toEqual(['1 c.Kilim_ListChangedCount']);
    });

    it('carries no draft or message to another record, even from a save still running', async () => {
        let finish;
        saveRows.mockReturnValue(new Promise((resolve) => (finish = resolve)));
        const element = await loaded();
        await edit(element, 'c1', 'LastName', 'Lovelace');
        await save(element);
        element.recordId = '001000000000002';
        getList.emit(listing());
        finish([{ id: 'c1', success: false, message: 'Old record.' }]);
        await flush();
        await flush();

        expect(valueOf(element, 'c1', 'LastName')).toBe('Ada');
        expect(findAll(element, '[role="alert"]')).toHaveLength(0);
        expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();
    });

    describe('while a save runs', () => {
        const pending = () => {
            let finish;
            saveRows.mockReturnValue(new Promise((resolve) => (finish = resolve)));
            return (results) => finish(results);
        };
        const settle = async () => {
            await flush();
            await flush();
        };

        it('keeps a value taken back to the old one, as a change against what was sent', async () => {
            const finish = pending();
            const element = await loaded();
            await edit(element, 'c1', 'LastName', 'Lovelace');
            await save(element);
            await edit(element, 'c1', 'LastName', 'Ada');
            refreshApex.mockImplementationOnce(() => {
                getList.emit(listing({ rows: [{ id: 'c1', LastName: 'Lovelace', Email: 'ada@example.com' }] }));
                return Promise.resolve();
            });
            finish([{ id: 'c1', success: true }]);
            await settle();
            expect(valueOf(element, 'c1', 'LastName')).toBe('Ada');
            expect(table(element).marks.c1.was).toEqual({ LastName: 'Lovelace' });
        });

        it('forgets the taken back value when the row was refused', async () => {
            const finish = pending();
            const element = await loaded();
            await edit(element, 'c1', 'LastName', 'Lovelace');
            await save(element);
            await edit(element, 'c1', 'LastName', 'Ada');
            finish([{ id: 'c1', success: false, message: 'No.' }]);
            await settle();
            expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();
            expect(table(element).marks.c1.message).toBeUndefined();
        });

        it('forgets the taken back value when the call fails', async () => {
            saveRows.mockRejectedValue({ body: { message: 'Gone.' } });
            const element = await loaded();
            await edit(element, 'c1', 'LastName', 'Lovelace');
            button(element, 'c.Kilim_ListSave').click();
            await edit(element, 'c1', 'LastName', 'Ada');
            await settle();
            expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();
        });

        it('ignores a change to a row that is no longer listed', async () => {
            const element = await loaded();
            const sent = () =>
                table(element).dispatchEvent(new CustomEvent('cellchange', { detail: { key: 'gone', field: 'Email', value: 'x' } }));
            expect(sent).not.toThrow();
            await flush();
            expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();
        });
    });

    it('does not send more changes than one Save takes', async () => {
        const rows = Array.from({ length: 201 }, (_, index) => ({ id: `c${index}`, LastName: 'A', Email: null }));
        const element = await loaded(listing({ rows }));
        for (const row of rows) {
            table(element).dispatchEvent(new CustomEvent('cellchange', { detail: { key: row.id, field: 'LastName', value: 'B' } }));
        }
        await flush();
        await save(element);
        expect(saveRows).not.toHaveBeenCalled();
        expect(find(element, '[role="alert"]').textContent).toBe('At most 200.');
        table(element).dispatchEvent(new CustomEvent('rowaction', { detail: { key: 'c0', name: 'undo' } }));
        await flush();
        expect(find(element, '[role="alert"]')).toBeNull();
    });

    describe('deleting', () => {
        const deletable = () => listing({ canDelete: true });
        async function act(element, key, name, field) {
            table(element).dispatchEvent(new CustomEvent('rowaction', { detail: { key, name, field } }));
            await flush();
        }
        const marks = (element) => table(element).marks;

        it('offers delete only when the page turns it on and the user may', async () => {
            const off = await loaded(deletable());
            expect(marks(off).c1?.actions).toBeUndefined();
            document.body.innerHTML = '';
            const denied = await loaded(listing({ canDelete: false }), { allowDelete: true });
            expect(marks(denied).c1?.actions).toBeUndefined();
            document.body.innerHTML = '';
            const on = await loaded(deletable(), { allowDelete: true });
            expect(marks(on).c1.actions).toEqual([{ name: 'delete', label: 'c.Kilim_ListDelete' }]);
        });

        it('marks a row, keeps the record, and undo restores only that row', async () => {
            const element = await loaded(deletable(), { allowDelete: true });
            await act(element, 'c1', 'delete');
            await act(element, 'c2', 'delete');
            expect(marks(element).c1.state).toBe('deleted');
            expect(marks(element).c1.actions).toEqual([{ name: 'undo', label: 'c.Kilim_ListUndo' }]);
            expect(table(element).rows).toHaveLength(2);
            expect(trail(element)).toEqual(['2 c.Kilim_ListDeletedCount']);
            expect(saveRows).not.toHaveBeenCalled();

            await act(element, 'c1', 'undo');
            expect(marks(element).c1.state).toBeUndefined();
            expect(marks(element).c2.state).toBe('deleted');
        });

        it('shows the old value of a changed cell and restores one cell or the row', async () => {
            const element = await loaded();
            await edit(element, 'c1', 'LastName', 'Lovelace');
            await edit(element, 'c1', 'Email', 'l@example.com');
            expect(marks(element).c1).toEqual({
                state: 'changed',
                was: { LastName: 'Ada', Email: 'ada@example.com' },
                actions: [{ name: 'undo', label: 'c.Kilim_ListUndo' }]
            });
            await act(element, 'c1', 'revert', 'Email');
            expect(valueOf(element, 'c1', 'Email')).toBe('ada@example.com');
            expect(valueOf(element, 'c1', 'LastName')).toBe('Lovelace');
            await act(element, 'c1', 'undo');
            expect(valueOf(element, 'c1', 'LastName')).toBe('Ada');
            expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();
        });

        it('sends a marked row as a delete, without its edits, and keeps the mark of a refused one', async () => {
            saveRows.mockResolvedValue([
                { id: 'c1', success: true },
                { id: 'c2', success: false, message: 'Has a case.' }
            ]);
            const element = await loaded(deletable(), { allowDelete: true });
            await edit(element, 'c1', 'LastName', 'Lovelace');
            await act(element, 'c1', 'delete');
            await act(element, 'c2', 'delete');
            await save(element);

            expect(JSON.parse(saveRows.mock.calls[0][0].changesJson)).toEqual([
                { id: 'c1', delete: true },
                { id: 'c2', delete: true }
            ]);
            expect(marks(element).c1.state).toBeUndefined();
            expect(marks(element).c2.state).toBe('deleted');
            expect(marks(element).c2.message).toBe('Has a case.');
            expect(notifyRecordUpdateAvailable).toHaveBeenCalledWith([{ recordId: '001000000000001' }]);
        });

        it('drops the marks on another record', async () => {
            const element = await loaded(deletable(), { allowDelete: true });
            await act(element, 'c1', 'delete');
            element.recordId = '001000000000002';
            getList.emit(deletable());
            await flush();
            expect(marks(element).c1.state).toBeUndefined();
            expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();
        });
    });

    describe('keyboard', () => {
        const creatable = () => listing({ canCreate: true, requiredColumns: [] });
        const pressed = async (element, key) => {
            const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
            find(element, 'textarea.kilim-paste').dispatchEvent(event);
            await flush();
            return event;
        };
        async function open(element) {
            button(element, 'c.Kilim_ImportOpen').click();
            await flush();
        }
        const watch = (node, name = 'focus') => (node[name] = jest.fn());

        it('closes the paste panel on Escape, keeps the key to itself and goes back to the button that opened it', async () => {
            const element = await loaded(creatable(), { allowAdd: true });
            await open(element);
            const focus = watch(button(element, 'c.Kilim_ImportOpen'));
            const event = await pressed(element, 'Escape');
            expect(find(element, 'textarea.kilim-paste')).toBeNull();
            expect(event.defaultPrevented).toBe(true);
            expect(focus).toHaveBeenCalled();
        });

        it('leaves the paste panel open on other keys', async () => {
            const element = await loaded(creatable(), { allowAdd: true });
            await open(element);
            const event = await pressed(element, 'a');
            expect(find(element, 'textarea.kilim-paste')).not.toBeNull();
            expect(event.defaultPrevented).toBe(false);
        });

        it('gives the focus back to Paste or import when the panel is closed', async () => {
            const element = await loaded(creatable(), { allowAdd: true });
            await open(element);
            const focus = watch(button(element, 'c.Kilim_ImportOpen'));
            button(element, 'c.Kilim_ListClose').click();
            await flush();
            expect(focus).toHaveBeenCalled();
        });

        it('moves the focus into a new row', async () => {
            const element = await loaded(creatable(), { allowAdd: true });
            const focusRow = watch(table(element), 'focusRow');
            button(element, 'c.Kilim_ListAdd').click();
            await flush();
            expect(focusRow).toHaveBeenCalledWith('new-1');
        });

        it('gives the focus to Add row after Cancel', async () => {
            const element = await loaded(creatable(), { allowAdd: true });
            await edit(element, 'c1', 'LastName', 'Ece');
            const focus = watch(button(element, 'c.Kilim_ListAdd'));
            button(element, 'c.Kilim_ListCancel').click();
            await flush();
            expect(focus).toHaveBeenCalled();
        });

        it('goes to the first cell after Cancel where rows cannot be added', async () => {
            const element = await loaded();
            await edit(element, 'c1', 'LastName', 'Ece');
            const focusCell = watch(table(element), 'focusCell');
            button(element, 'c.Kilim_ListCancel').click();
            await flush();
            expect(focusCell).toHaveBeenCalledWith('c1', 'LastName');
        });
    });

    describe('adding', () => {
        const creatable = (extra) =>
            listing({
                canCreate: true,
                requiredColumns: [{ key: 'Stage', label: 'Stage', type: 'text', createable: true, required: true }],
                ...extra
            });
        const addButton = (element) => button(element, 'c.Kilim_ListAdd');
        async function add(element) {
            addButton(element).click();
            await flush();
        }

        it('offers it only when the page turns it on and the user may', async () => {
            expect(addButton(await loaded(creatable()))).toBeUndefined();
            document.body.innerHTML = '';
            expect(addButton(await loaded(creatable({ canCreate: false }), { allowAdd: true }))).toBeUndefined();
            document.body.innerHTML = '';
            expect(addButton(await loaded(creatable(), { allowAdd: true })).disabled).toBe(false);
        });

        it('disables adding and names the field that stands in the way', async () => {
            const element = await loaded(creatable({ canCreate: false, addBlockedBy: 'Contact ID' }), { allowAdd: true });
            expect(addButton(element).disabled).toBe(true);
            expect(text(element)).toContain('Blocked by Contact ID');
        });

        it('adds a row on top with its required fields, and undo removes that row only', async () => {
            const element = await loaded(creatable(), { allowAdd: true });
            await add(element);
            await add(element);
            expect(table(element).rows.map((row) => row.id)).toEqual(['new-2', 'new-1', 'c1', 'c2']);
            expect(table(element).marks['new-1']).toEqual({
                state: 'added',
                actions: [{ name: 'undo', label: 'c.Kilim_ListUndo' }],
                extra: creatable().requiredColumns
            });
            expect(trail(element)).toEqual(['2 c.Kilim_ListAddedCount']);
            table(element).dispatchEvent(new CustomEvent('rowaction', { detail: { key: 'new-2', name: 'undo' } }));
            await flush();
            expect(table(element).rows.map((row) => row.id)).toEqual(['new-1', 'c1', 'c2']);
        });

        it('sends new rows without their blanks, and keeps the one the org refuses', async () => {
            saveRows.mockResolvedValue([
                { key: 'new-2', success: false, message: 'Stage is required.' },
                { key: 'new-1', id: 'c9', success: true }
            ]);
            const element = await loaded(creatable(), { allowAdd: true });
            await add(element);
            await add(element);
            await edit(element, 'new-1', 'LastName', 'Cem');
            await edit(element, 'new-1', 'Email', null);
            await save(element);

            expect(JSON.parse(saveRows.mock.calls[0][0].changesJson)).toEqual([
                { key: 'new-2', values: {} },
                { key: 'new-1', values: { LastName: 'Cem' } }
            ]);
            expect(table(element).rows.map((row) => row.id)).toEqual(['new-2', 'c1', 'c2']);
            expect(table(element).marks['new-2'].message).toBe('Stage is required.');
            expect(refreshApex).toHaveBeenCalled();
        });

        it('keeps what was typed into a new row while it was being saved', async () => {
            let finish;
            saveRows.mockReturnValue(new Promise((resolve) => (finish = resolve)));
            const element = await loaded(creatable(), { allowAdd: true });
            await add(element);
            await edit(element, 'new-1', 'LastName', 'Cem');
            await save(element);
            expect(addButton(element).disabled).toBe(true);
            await edit(element, 'new-1', 'Email', 'cem@example.com');
            getList.emit(creatable({ rows: [{ id: 'c9', LastName: 'Cem', Email: null }] }));
            finish([{ key: 'new-1', id: 'c9', success: true }]);
            await flush();
            await flush();

            expect(table(element).rows).toEqual([{ id: 'c9', LastName: 'Cem', Email: 'cem@example.com' }]);
            expect(table(element).marks.c9.state).toBe('changed');
        });

        const readsAgainAs = (data) =>
            refreshApex.mockImplementationOnce(() => {
                getList.emit(data);
                return Promise.resolve();
            });

        it('keeps a refused row that the reload no longer returns, until it is no longer unsaved', async () => {
            saveRows.mockResolvedValue([
                { key: 'new-1', id: 'c9', success: true },
                { id: 'c2', success: false, message: 'Email: invalid' }
            ]);
            const element = await loaded(creatable({ truncated: true }), { allowAdd: true });
            await add(element);
            await edit(element, 'new-1', 'LastName', 'Cem');
            await edit(element, 'c2', 'Email', 'nope');
            readsAgainAs(creatable({ truncated: true, rows: [{ id: 'c9', LastName: 'Cem' }, listing().rows[0]] }));
            await save(element);

            expect(table(element).rows.map((row) => row.id)).toEqual(['c9', 'c1', 'c2']);
            expect(valueOf(element, 'c2', 'Email')).toBe('nope');
            expect(table(element).marks.c2.message).toBe('Email: invalid');
            expect(table(element).marks.c2.was).toEqual({ Email: null });

            button(element, 'c.Kilim_ListCancel').click();
            await flush();
            expect(table(element).rows.map((row) => row.id)).toEqual(['c9', 'c1']);
        });

        it('lets a saved row go when the reload no longer returns it', async () => {
            saveRows.mockResolvedValue([{ id: 'c2', success: true }]);
            const element = await loaded(creatable({ truncated: true }));
            await edit(element, 'c2', 'Email', 'bora@example.com');
            readsAgainAs(creatable({ truncated: true, rows: [listing().rows[0]] }));
            await save(element);
            expect(table(element).rows.map((row) => row.id)).toEqual(['c1']);
        });

        it('shows what was sent as the saved value of a row the reload no longer returns', async () => {
            let finish;
            saveRows.mockReturnValue(new Promise((resolve) => (finish = resolve)));
            const element = await loaded(creatable({ truncated: true }));
            await edit(element, 'c2', 'Email', 'sent@example.com');
            await save(element);
            await edit(element, 'c2', 'Email', null);
            readsAgainAs(creatable({ truncated: true, rows: [listing().rows[0]] }));
            finish([{ id: 'c2', success: true }]);
            await flush();
            await flush();

            expect(table(element).marks.c2.was).toEqual({ Email: 'sent@example.com' });
            await edit(element, 'c2', 'Email', 'x@example.com');
            await edit(element, 'c2', 'Email', null);
            expect(valueOf(element, 'c2', 'Email')).toBeNull();
            expect(trail(element)).toEqual(['1 c.Kilim_ListChangedCount']);
        });

        it('gives the focus to Add row when a new row is taken back', async () => {
            const element = await loaded(creatable(), { allowAdd: true });
            await add(element);
            const focus = jest.fn();
            addButton(element).focus = focus;
            table(element).dispatchEvent(new CustomEvent('rowaction', { detail: { key: 'new-1', name: 'undo' } }));
            await flush();
            expect(focus).toHaveBeenCalled();
        });

        it('drops new rows on another record', async () => {
            const element = await loaded(creatable(), { allowAdd: true });
            await add(element);
            element.recordId = '001000000000002';
            getList.emit(creatable());
            await flush();
            expect(table(element).rows).toHaveLength(2);
        });
    });

    describe('trail', () => {
        it('counts each kind of change in its own colour, next to one Save and Cancel', async () => {
            const element = await loaded(listing({ canCreate: true, canDelete: true }), { allowAdd: true, allowDelete: true });
            expect(text(element)).toContain('c.Kilim_ListNoChanges');
            expect(table(element).editMode).toBe('click');

            await edit(element, 'c1', 'LastName', 'Lovelace');
            table(element).dispatchEvent(new CustomEvent('rowaction', { detail: { key: 'c2', name: 'delete' } }));
            button(element, 'c.Kilim_ListAdd').click();
            await flush();

            expect(trail(element)).toEqual([
                '1 c.Kilim_ListChangedCount',
                '1 c.Kilim_ListAddedCount',
                '1 c.Kilim_ListDeletedCount'
            ]);
            expect(findAll(element, '.kilim-seg').map((seg) => seg.className)).toEqual([
                'kilim-seg kilim-tone-saffron',
                'kilim-seg kilim-tone-green',
                'kilim-seg kilim-tone-madder'
            ]);
            expect(text(element)).not.toContain('c.Kilim_ListNoChanges');
            expect(button(element, 'c.Kilim_ListSave')).not.toBeUndefined();
            expect(button(element, 'c.Kilim_ListCancel')).not.toBeUndefined();
        });

        it('is left out of a list that can only be read', async () => {
            const element = await loaded(listing({ canEdit: false }));
            expect(find(element, '.kilim-trail')).toBeNull();
        });
    });

    describe('lookups', () => {
        const lookup = { key: 'CaseId', label: 'Case', type: 'reference', editable: true, createable: true, target: 'Case', targetNameField: 'CaseNumber' };
        const withLookup = () =>
            listing({
                canCreate: true,
                columns: [...listing().columns, lookup],
                rows: [{ id: 'c1', LastName: 'Ada', CaseId: '0001', CaseId__id: '500A' }]
            });
        const picker = (element) => find(element, 'lightning-record-picker');
        async function search(element, key = 'c1') {
            const row = table(element).rows.find((item) => item.id === key);
            table(element).dispatchEvent(new CustomEvent('celledit', { detail: { key, field: 'CaseId', row } }));
            await flush();
        }
        async function choose(element, recordId, name) {
            picker(element).dispatchEvent(new CustomEvent('change', { detail: { recordId } }));
            await flush();
            if (recordId) {
                getRecord.emit({ data: { id: recordId, fields: { CaseNumber: { value: name } } } });
                await flush();
            }
        }

        it('opens a record search under the table', async () => {
            const element = await loaded(withLookup());
            expect(table(element).columns[2].picker).toBe(true);
            expect(picker(element)).toBeNull();
            await search(element);
            expect(picker(element).objectApiName).toBe('Case');
            expect(picker(element).value).toBe('500A');
            expect(picker(element).displayInfo).toEqual({ primaryField: 'CaseNumber' });
            expect(picker(element).matchingInfo).toEqual({ primaryField: { fieldPath: 'CaseNumber' } });
            expect(picker(element).label).toBe('Case for Ada');
            button(element, 'c.Kilim_ListClose').click();
            await flush();
            expect(picker(element)).toBeNull();
        });

        const pick = async (element, recordId) => {
            picker(element).dispatchEvent(new CustomEvent('change', { detail: { recordId } }));
            await flush();
        };
        const named = async (id, name) => {
            getRecord.emit({ data: { id, fields: { CaseNumber: { value: name } } } });
            await flush();
        };

        it('keeps a choice whose name has not arrived when the search is closed or saved', async () => {
            saveRows.mockResolvedValue([{ id: 'c1', success: true }]);
            const element = await loaded(withLookup());
            await search(element);
            await pick(element, '500B');
            button(element, 'c.Kilim_ListClose').click();
            await flush();
            expect(valueOf(element, 'c1', 'CaseId')).toBe('…');
            await named('500B', '0002');
            expect(valueOf(element, 'c1', 'CaseId')).toBe('0002');
            await save(element);
            expect(JSON.parse(saveRows.mock.calls[0][0].changesJson)).toEqual([{ id: 'c1', values: { CaseId: '500B' } }]);
        });

        it('shows a name it already knows at once', async () => {
            const element = await loaded(withLookup());
            await search(element);
            await choose(element, '500B', '0002');
            table(element).dispatchEvent(new CustomEvent('rowaction', { detail: { key: 'c1', name: 'undo' } }));
            await flush();
            await search(element);
            await pick(element, '500B');
            expect(valueOf(element, 'c1', 'CaseId')).toBe('0002');
            expect(picker(element)).toBeNull();
        });

        it('leaves no change behind when the name of a new row lookup arrives during its save', async () => {
            let finish;
            saveRows.mockReturnValue(new Promise((resolve) => (finish = resolve)));
            const element = await loaded(withLookup(), { allowAdd: true });
            button(element, 'c.Kilim_ListAdd').click();
            await flush();
            await search(element, 'new-1');
            await pick(element, '500B');
            await save(element);
            await named('500B', '0002');
            getList.emit(listing({ columns: withLookup().columns, rows: [{ id: 'c9', CaseId: '0002', CaseId__id: '500B' }] }));
            finish([{ key: 'new-1', id: 'c9', success: true }]);
            await flush();
            await flush();
            expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();
        });

        const twoCases = () =>
            listing({
                canCreate: true,
                columns: [...listing().columns, lookup],
                rows: [{ id: 'c1', LastName: 'Ada' }, { id: 'c2', LastName: 'Bora' }]
            });
        const held = () => {
            let finish;
            saveRows.mockReturnValue(new Promise((resolve) => (finish = resolve)));
            return async (results) => {
                finish(results);
                await flush();
                await flush();
            };
        };
        const refusal = [{ id: 'c1', success: false, message: 'No.' }];

        it('keeps a choice whose name arrives during a save that is then refused', async () => {
            const finish = held();
            const element = await loaded(withLookup());
            await search(element);
            await pick(element, '500B');
            await save(element);
            await named('500B', '0002');
            await finish(refusal);
            expect(valueOf(element, 'c1', 'CaseId')).toBe('0002');
            expect(table(element).marks.c1.message).toBe('No.');
        });

        it('keeps the refusal message when the name arrives after it', async () => {
            saveRows.mockResolvedValue(refusal);
            const element = await loaded(withLookup());
            await search(element);
            await pick(element, '500B');
            await save(element);
            await named('500B', '0002');
            expect(valueOf(element, 'c1', 'CaseId')).toBe('0002');
            expect(table(element).marks.c1.message).toBe('No.');
        });

        it('names both cells when a second record is chosen before the first name arrives', async () => {
            const element = await loaded(twoCases());
            await search(element, 'c1');
            await pick(element, '500B');
            await search(element, 'c2');
            await pick(element, '500C');
            await named('500B', '0002');
            await named('500C', '0003');
            expect([valueOf(element, 'c1', 'CaseId'), valueOf(element, 'c2', 'CaseId')]).toEqual(['0002', '0003']);
            expect(picker(element)).toBeNull();
        });

        it('names a lookup chosen on a new row while that row is being saved', async () => {
            const finish = held();
            const element = await loaded(withLookup(), { allowAdd: true });
            button(element, 'c.Kilim_ListAdd').click();
            await flush();
            await save(element);
            await search(element, 'new-1');
            await pick(element, '500B');
            getList.emit(listing({ columns: withLookup().columns, rows: [{ id: 'c9' }] }));
            await finish([{ key: 'new-1', id: 'c9', success: true }]);
            await named('500B', '0002');
            expect(valueOf(element, 'c9', 'CaseId')).toBe('0002');
        });

        it('keeps a sent value that was changed away and back while its save is refused', async () => {
            const finish = held();
            const element = await loaded();
            await edit(element, 'c1', 'LastName', 'Lovelace');
            await save(element);
            await edit(element, 'c1', 'LastName', 'Ada');
            await edit(element, 'c1', 'LastName', 'Lovelace');
            await finish(refusal);
            expect(valueOf(element, 'c1', 'LastName')).toBe('Lovelace');
        });

        it('closes a search opened during a save for a row the save removes', async () => {
            let finish;
            saveRows.mockReturnValue(new Promise((resolve) => (finish = resolve)));
            const element = await loaded(withLookup(), { allowAdd: true });
            button(element, 'c.Kilim_ListAdd').click();
            await flush();
            await save(element);
            await search(element, 'new-1');
            finish([{ key: 'new-1', id: 'c9', success: true }]);
            await flush();
            await flush();
            expect(picker(element)).toBeNull();
        });

        it('moves the focus into the search once it is ready', async () => {
            const element = await loaded(withLookup());
            await search(element);
            picker(element).focus = jest.fn();
            picker(element).dispatchEvent(new CustomEvent('ready'));
            expect(picker(element).focus).toHaveBeenCalled();
        });

        it('replaces the search when another cell asks', async () => {
            const element = await loaded(
                listing({ columns: [...listing().columns, lookup], rows: [{ id: 'c1' }, { id: 'c2' }] })
            );
            await search(element, 'c1');
            const first = picker(element);
            await search(element, 'c2');
            expect(picker(element)).not.toBe(first);
        });

        it('keeps the chosen record as a change shown by name, and sends its id', async () => {
            saveRows.mockResolvedValue([{ id: 'c1', success: true }]);
            const element = await loaded(withLookup());
            await search(element);
            await choose(element, '500B', '0002');

            expect(picker(element)).toBeNull();
            expect(valueOf(element, 'c1', 'CaseId')).toBe('0002');
            expect(table(element).marks.c1.was).toEqual({ CaseId: '0001' });
            await save(element);
            expect(JSON.parse(saveRows.mock.calls[0][0].changesJson)).toEqual([{ id: 'c1', values: { CaseId: '500B' } }]);
            expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();
        });

        it('drops the change when the saved record is chosen again or the cell is restored', async () => {
            const element = await loaded(withLookup());
            await search(element);
            await choose(element, '500B', '0002');
            await search(element);
            await choose(element, '500A', '0001');
            expect(button(element, 'c.Kilim_ListSave')).toBeUndefined();

            await search(element);
            await choose(element, null);
            expect(valueOf(element, 'c1', 'CaseId')).toBeNull();
            table(element).dispatchEvent(new CustomEvent('rowaction', { detail: { key: 'c1', name: 'revert', field: 'CaseId' } }));
            await flush();
            expect(table(element).rows[0]).toEqual(withLookup().rows[0]);
        });

        it('fills a lookup of a new row', async () => {
            saveRows.mockResolvedValue([{ key: 'new-1', id: 'c9', success: true }]);
            const element = await loaded(withLookup(), { allowAdd: true });
            button(element, 'c.Kilim_ListAdd').click();
            await flush();
            await search(element, 'new-1');
            await choose(element, '500B', '0002');
            expect(valueOf(element, 'new-1', 'CaseId')).toBe('0002');
            await save(element);
            expect(JSON.parse(saveRows.mock.calls[0][0].changesJson)).toEqual([{ key: 'new-1', values: { CaseId: '500B' } }]);
        });

        it('closes the search on Save and on Cancel', async () => {
            saveRows.mockResolvedValue([{ id: 'c1', success: true }]);
            const element = await loaded(withLookup());
            await search(element);
            await choose(element, null);
            button(element, 'c.Kilim_ListCancel').click();
            await flush();
            expect(picker(element)).toBeNull();

            await search(element);
            await choose(element, null);
            await save(element);
            expect(picker(element)).toBeNull();
        });

        it('closes the search when another record is opened', async () => {
            const element = await loaded(withLookup());
            await search(element);
            element.recordId = '001000000000002';
            getList.emit(withLookup());
            await flush();
            expect(picker(element)).toBeNull();
        });
    });

    describe('colour rules', () => {
        const tonesOf = (element) => Object.fromEntries(table(element).columns.map((column) => [column.key, column.tones]));

        it('gives each column the tones of its rules', async () => {
            const element = await loaded(listing(), { colourRules: 'lastname: Ada=green; Email: x=nope; Missing: a=teal' });
            expect(tonesOf(element)).toEqual({ LastName: { Ada: 'green' }, Email: undefined });
        });

        it('shows the list when the rules cannot be read', async () => {
            const element = await loaded(listing(), { colourRules: '{"LastName": "green"}' });
            expect(table(element).rows).toHaveLength(2);
            expect(tonesOf(element)).toEqual({ LastName: undefined, Email: undefined });
        });
    });
});
