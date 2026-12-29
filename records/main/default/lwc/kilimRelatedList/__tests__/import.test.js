import { createElement } from 'lwc';
import KilimRelatedList from 'c/kilimRelatedList';
import getList from '@salesforce/apex/KilimRelatedListController.getList';
import saveRows from '@salesforce/apex/KilimRelatedListController.saveRows';
import existingEmails from '@salesforce/apex/KilimRelatedListController.existingEmails';

jest.mock(
    '@salesforce/apex/KilimRelatedListController.getList',
    () => {
        const { createApexTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { default: createApexTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);
jest.mock('@salesforce/apex/KilimRelatedListController.saveRows', () => ({ default: jest.fn() }), { virtual: true });
jest.mock('@salesforce/apex/KilimRelatedListController.existingEmails', () => ({ default: jest.fn(() => Promise.resolve([])) }), {
    virtual: true
});
jest.mock('@salesforce/apex', () => ({ refreshApex: jest.fn(() => Promise.resolve()) }), { virtual: true });
jest.mock(
    'lightning/uiRecordApi',
    () => {
        const { createTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { getRecord: createTestWireAdapter(jest.fn()), notifyRecordUpdateAvailable: jest.fn(() => Promise.resolve()) };
    },
    { virtual: true }
);
jest.mock('@salesforce/i18n/locale', () => ({ default: 'en-US' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportTooMany', () => ({ default: 'No more than {0} rows.' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportExtraValues', () => ({ default: 'Row {0} has too many values.' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportColumn', () => ({ default: 'Column {0}' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportTooBig', () => ({ default: 'The file is over {0} MB.' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportTooLong', () => ({ default: 'Too long: at most {0} characters' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_DuplicateBlocked', () => ({ default: '{0}: a matching record already exists' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportUse', () => ({ default: 'Use {0}' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportBadCheckbox', () => ({ default: 'Not yes or no: {0}' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportReady', () => ({ default: '{0} ready' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportDuplicates', () => ({ default: '{0} duplicate' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportToFix', () => ({ default: '{0} to fix' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportThread', () => ({ default: 'Row {0}: {1}' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportUnused', () => ({ default: 'Not imported: {0}' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportSourceFor', () => ({ default: 'Pasted column for {0}' }), { virtual: true });

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const settle = async () => {
    for (let i = 0; i < 4; i += 1) {
        await flush();
    }
};
const COLUMNS = [
    { key: 'LastName', label: 'Last Name', type: 'text', editable: true, createable: true, required: true },
    { key: 'Email', label: 'Email', type: 'text', email: true, editable: true, createable: true }
];
const listing = (extra) => ({
    label: 'Contacts',
    canEdit: true,
    canCreate: true,
    truncated: false,
    columns: COLUMNS,
    rows: [{ id: 'c1', LastName: 'Ada', Email: 'ada@example.com' }],
    ...extra
});

async function loaded(data = listing(), props) {
    const element = createElement('c-kilim-related-list', { is: KilimRelatedList });
    Object.assign(element, {
        recordId: '001000000000001',
        childObject: 'Contact',
        relationshipField: 'AccountId',
        fields: 'LastName, Email',
        allowAdd: true,
        ...props
    });
    document.body.appendChild(element);
    getList.emit(data);
    await flush();
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);
const findAll = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const table = (element) => find(element, 'c-kilim-data-list');
const button = (element, label) => findAll(element, 'lightning-button').find((node) => node.label === label);
const trail = (element) =>
    findAll(element, '.kilim-seg').map((seg) => `${seg.querySelector('b').textContent} ${seg.querySelector('span').textContent}`);
const newRows = (element) => table(element).rows.filter((row) => String(row.id).startsWith('new-'));
const problem = (element) => find(element, '.kilim-import [role="alert"]')?.textContent;
const area = (element) => find(element, '.kilim-import');

async function open(element) {
    button(element, 'c.Kilim_ImportOpen').click();
    await flush();
}
async function paste(element, text) {
    if (!area(element)) {
        await open(element);
    }
    const event = new CustomEvent('paste', { cancelable: true });
    event.clipboardData = { getData: () => text };
    find(element, 'textarea.kilim-paste').dispatchEvent(event);
    await settle();
    return event;
}
async function drop(element, files, text = '') {
    const event = new CustomEvent('drop', { cancelable: true });
    event.dataTransfer = { files, getData: () => text };
    area(element).dispatchEvent(event);
    await settle();
    return event;
}
const TWO = 'Last Name\tEmail\nKara\tmert.kara@example.com\nDemir\tkaan.demir@example.com';

describe('c-kilim-related-list: paste or import', () => {
    afterEach(() => {
        document.body.innerHTML = '';
        jest.clearAllMocks();
    });

    it('is offered exactly where Add row is', async () => {
        expect(button(await loaded(), 'c.Kilim_ImportOpen')).toBeDefined();
        document.body.innerHTML = '';
        expect(button(await loaded(listing(), { allowAdd: false }), 'c.Kilim_ImportOpen')).toBeUndefined();
        document.body.innerHTML = '';
        expect(button(await loaded(listing({ canCreate: false })), 'c.Kilim_ImportOpen')).toBeUndefined();
        document.body.innerHTML = '';
        const blocked = await loaded(listing({ canCreate: false, addBlockedBy: 'Owner' }));
        expect(button(blocked, 'c.Kilim_ImportOpen').disabled).toBe(true);
    });

    it('opens a drop area with a paste target and a file chooser, and closes it again', async () => {
        const element = await loaded();
        expect(area(element)).toBeNull();
        await open(element);
        expect(find(element, 'textarea.kilim-paste')).not.toBeNull();
        expect(find(element, 'input[type="file"]').accept).toContain('.csv');
        button(element, 'c.Kilim_ListClose').click();
        await flush();
        expect(area(element)).toBeNull();
    });

    it('turns pasted lines into new rows, in their order, and writes nothing', async () => {
        const element = await loaded();
        const event = await paste(element, TWO);
        expect(event.defaultPrevented).toBe(true);
        expect(newRows(element).map(({ LastName, Email }) => [LastName, Email])).toEqual([
            ['Kara', 'mert.kara@example.com'],
            ['Demir', 'kaan.demir@example.com']
        ]);
        expect(table(element).marks[newRows(element)[0].id].state).toBe('added');
        expect(area(element)).toBeNull();
        expect(button(element, 'c.Kilim_ListSave')).toBeDefined();
        expect(saveRows).not.toHaveBeenCalled();
    });

    it('takes what lands in the paste target when the clipboard cannot be read', async () => {
        const element = await loaded();
        await open(element);
        const target = find(element, 'textarea.kilim-paste');
        target.value = TWO;
        target.dispatchEvent(new CustomEvent('change'));
        await settle();
        expect(newRows(element)).toHaveLength(2);
    });

    it.each([
        ['people.csv', 'Last Name,Email\n"Kara, Jr.",k@example.com'],
        ['people.CSV', 'Last Name;Email\n"Kara, Jr.";k@example.com']
    ])('reads a dropped file: %s', async (name, content) => {
        const element = await loaded();
        await open(element);
        const event = await drop(element, [new File([content], name)]);
        expect(event.defaultPrevented).toBe(true);
        expect(newRows(element).map((row) => row.LastName)).toEqual(['Kara, Jr.']);
        expect(saveRows).not.toHaveBeenCalled();
    });

    it('reads a chosen file and dropped text too', async () => {
        const element = await loaded();
        await open(element);
        const chooser = find(element, 'input[type="file"]');
        Object.defineProperty(chooser, 'files', { value: [new File([TWO], 'people.tsv')] });
        chooser.dispatchEvent(new CustomEvent('change'));
        await settle();
        expect(newRows(element)).toHaveLength(2);
        await open(element);
        await drop(element, [], 'Last Name\nSahin');
        expect(newRows(element).map((row) => row.LastName)).toEqual(['Sahin', 'Kara', 'Demir']);
    });

    it('lets a file be dragged over the area', async () => {
        const element = await loaded();
        await open(element);
        const event = new CustomEvent('dragover', { cancelable: true });
        area(element).dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
    });

    it.each([
        ['Last Name', 'c.Kilim_ImportNoRows'],
        ['Surname\nKara', 'c.Kilim_ImportNoMatch'],
        ['Last Name\n"Kara', 'c.Kilim_ImportUnreadable'],
        ['Last Name,Email\nKara,k@x.com\nAcme, Inc,a@x.com', 'Row 2 has too many values.'],
        [['Last Name', ...Array(201).fill('x')].join('\n'), 'No more than 200 rows.']
    ])('adds nothing and says why: %s', async (text, reason) => {
        const element = await loaded();
        await open(element);
        const target = find(element, 'textarea.kilim-paste');
        target.value = text;
        target.dispatchEvent(new CustomEvent('change'));
        await settle();
        expect(problem(element)).toBe(reason);
        expect(newRows(element)).toHaveLength(0);
    });

    it('refuses a file that is not a text table', async () => {
        const element = await loaded();
        await open(element);
        await drop(element, [new File([TWO], 'people.xlsx')]);
        expect(problem(element)).toBe('c.Kilim_ImportUnreadable');
        expect(newRows(element)).toHaveLength(0);
    });

    it('says the size limit for a file over it, without reading it', async () => {
        const element = await loaded();
        await open(element);
        await drop(element, [new File(['Last Name\n' + 'x'.repeat(2000000)], 'people.csv')]);
        expect(problem(element)).toBe('The file is over 2 MB.');
        expect(newRows(element)).toHaveLength(0);
    });

    it('counts what is already pending against the limit', async () => {
        const element = await loaded();
        button(element, 'c.Kilim_ListAdd').click();
        await paste(element, ['Last Name', ...Array(200).fill('x')].join('\n'));
        expect(problem(element)).toBe('No more than 200 rows.');
        expect(newRows(element)).toHaveLength(1);
        await paste(element, ['Last Name', ...Array(199).fill('x')].join('\n'));
        expect(newRows(element)).toHaveLength(200);
    });

    it('drops the imported rows on Cancel', async () => {
        const element = await loaded();
        await paste(element, TWO);
        button(element, 'c.Kilim_ListCancel').click();
        await flush();
        expect(newRows(element)).toHaveLength(0);
    });

    it('drops the imported rows and a file still being read when the record changes', async () => {
        const element = await loaded();
        await paste(element, TWO);
        await open(element);
        const event = new CustomEvent('drop', { cancelable: true });
        event.dataTransfer = { files: [new File([TWO], 'people.csv')], getData: () => '' };
        area(element).dispatchEvent(event);
        element.recordId = '001000000000002';
        getList.emit(listing({ rows: [] }));
        await settle();
        expect(table(element).rows).toEqual([]);
        expect(area(element)).toBeNull();
    });
});

const WIDE = [
    ...COLUMNS,
    { key: 'Birthdate', label: 'Birthdate', type: 'date', editable: true, createable: true },
    { key: 'Score__c', label: 'Score', type: 'number', editable: true, createable: true },
    { key: 'Active__c', label: 'Active', type: 'checkbox', editable: true, createable: true },
    { key: 'ReportsToId', label: 'Reports To', type: 'reference', editable: true, createable: true },
    { key: 'Stamp', label: 'Stamp', type: 'datetime', createable: false }
];
const wide = () => loaded(listing({ columns: WIDE, requiredColumns: [{ key: 'Code__c', label: 'Code', type: 'text', createable: true, required: true }] }));
const marksOf = (element, index) => table(element).marks[newRows(element)[index].id];
const threads = (element) => findAll(element, 'button.kilim-thread');
const summary = (element) => find(element, '.kilim-loom-count')?.textContent;
const act = async (element, name, detail) => {
    table(element).dispatchEvent(new CustomEvent(name, { detail }));
    await flush();
};
const change = (element, index, field, value) =>
    act(element, 'cellchange', { key: newRows(element)[index].id, field, value, row: {} });
const save = async (element) => {
    button(element, 'c.Kilim_ListSave').click();
    await settle();
};
const MIXED =
    'Last Name\tEmail\tBirthdate\tScore\tActive\tCode\tNote\n' +
    'Kara\tmert.kara@example.com\t3/5/2026\t1,200\tyes\tA\tfair\n' +
    '\tkaan.demir(at)example.com\tsoon\tten\tmaybe\t\tcall';

describe('c-kilim-related-list: rows in review', () => {
    beforeEach(() => saveRows.mockImplementation(({ changesJson }) =>
        Promise.resolve(JSON.parse(changesJson).map(({ key, id }) => ({ key, id: id || `id-${key}`, success: true })))
    ));
    afterEach(() => {
        document.body.innerHTML = '';
        jest.clearAllMocks();
    });

    it('marks each value it cannot read, and each required one that is missing, in its cell', async () => {
        const element = await wide();
        await paste(element, MIXED);
        expect(marksOf(element, 0).issues).toEqual({});
        expect(marksOf(element, 1).issues).toEqual({
            LastName: { message: 'c.Kilim_ImportRequired' },
            Email: { message: 'c.Kilim_ImportBadEmail', asTyped: false, actions: [{ name: 'use', label: 'Use kaan.demir@example.com' }] },
            Birthdate: { message: 'c.Kilim_ImportBadDate', asTyped: true },
            Score__c: { message: 'c.Kilim_ImportBadNumber', asTyped: true },
            Active__c: { message: 'Not yes or no: maybe', asTyped: false, actions: [{ name: 'no', label: 'c.Kilim_ImportLeaveUnchecked' }] },
            Code__c: { message: 'c.Kilim_ImportRequired' }
        });
        expect(newRows(element)[0]).toMatchObject({ Birthdate: '2026-03-05', Score__c: '1200', Active__c: true });
        expect(newRows(element)[1]).toMatchObject({ Birthdate: 'soon', Score__c: 'ten' });
    });

    it('does not mark a row that was added by hand', async () => {
        const element = await wide();
        button(element, 'c.Kilim_ListAdd').click();
        await flush();
        expect(marksOf(element, 0).issues).toBeUndefined();
        expect(find(element, '.kilim-loom')).toBeNull();
    });

    it('takes the fix made in the cell, read the way the paste was', async () => {
        const element = await wide();
        await paste(element, MIXED);
        await change(element, 1, 'LastName', 'Demir');
        await change(element, 1, 'Code__c', 'B');
        await change(element, 1, 'Birthdate', '12/31/2026');
        await change(element, 1, 'Score__c', '7.5');
        await change(element, 1, 'Active__c', false);
        expect(Object.keys(marksOf(element, 1).issues)).toEqual(['Email']);
        expect(newRows(element)[1]).toMatchObject({ Birthdate: '2026-12-31', Score__c: '7.5', Active__c: false });
        await change(element, 1, 'Email', 'still wrong');
        expect(marksOf(element, 1).issues.Email.message).toBe('c.Kilim_ImportBadEmail');
        await change(element, 1, 'Email', null);
        expect(marksOf(element, 1).issues).toEqual({});
    });

    it('answers no to a checkbox it could not read in one press', async () => {
        const element = await wide();
        await paste(element, MIXED);
        const row = newRows(element)[1].id;
        expect(marksOf(element, 1).issues.Active__c.actions).toEqual([{ name: 'no', label: 'c.Kilim_ImportLeaveUnchecked' }]);
        await act(element, 'rowaction', { key: row, name: 'no', field: 'Active__c' });
        expect(newRows(element)[1].Active__c).toBe(false);
        expect(marksOf(element, 1).issues.Active__c).toBeUndefined();
    });

    it('takes the offered address in one press', async () => {
        const element = await wide();
        await paste(element, MIXED);
        await act(element, 'rowaction', { key: newRows(element)[1].id, name: 'use', field: 'Email' });
        expect(newRows(element)[1].Email).toBe('kaan.demir@example.com');
        expect(marksOf(element, 1).issues.Email).toBeUndefined();
    });

    it('shows one thread for each pasted row, which moves to its row', async () => {
        const element = await wide();
        await paste(element, MIXED);
        expect(summary(element)).toContain('1 ready');
        expect(summary(element)).toContain('1 to fix');
        expect(threads(element).map((node) => node.getAttribute('aria-label'))).toEqual([
            'Row 1: c.Kilim_ImportStateReady',
            'Row 2: c.Kilim_ImportStateFix'
        ]);
        expect(threads(element)[1].classList).toContain('kilim-thread-fix');
        const focused = jest.fn();
        table(element).focusRow = focused;
        threads(element)[1].click();
        expect(focused).toHaveBeenCalledWith(newRows(element)[1].id);
    });

    it('names the pasted columns that go nowhere', async () => {
        const element = await wide();
        await paste(element, MIXED);
        expect(find(element, '.kilim-unused').textContent).toBe('Not imported: Note');
    });

    it('tells apart repeated headings and names columns without one, and leaves out empty ones', async () => {
        const element = await wide();
        await paste(element, 'Last Name\tEmail\tEmail\t\t\nKara\ta@x.com\tb@x.com\tfair\t');
        expect(find(element, '.kilim-unused').textContent).toBe('Not imported: Email (2), Column 4');
        const { source } = table(element).columns.find((column) => column.key === 'Email');
        expect(source.options.map((option) => option.label)).toEqual(['c.Kilim_ImportSkipColumn', 'Last Name', 'Email', 'Email (2)', 'Column 4']);
        await act(element, 'sourcechange', { key: 'Email', value: 'Email (2)' });
        expect(newRows(element)[0].Email).toBe('b@x.com');
        expect(find(element, '.kilim-unused').textContent).toBe('Not imported: Email, Column 4');
        await act(element, 'sourcechange', { key: 'LastName', value: 'Column 4' });
        expect(newRows(element)[0].LastName).toBe('fair');
    });

    it('offers in each heading the pasted columns, only where a new row can take one', async () => {
        const element = await wide();
        expect(table(element).columns.some((column) => column.source)).toBe(false);
        await paste(element, 'Last Name\tNote\nKara\tfair');
        const sources = Object.fromEntries(table(element).columns.map((column) => [column.key, column.source]));
        expect(sources.LastName).toEqual({
            label: 'Pasted column for Last Name',
            value: 'Last Name',
            options: [
                { label: 'c.Kilim_ImportSkipColumn', value: '' },
                { label: 'Last Name', value: 'Last Name' },
                { label: 'Note', value: 'Note' }
            ]
        });
        expect(sources.Email.value).toBe('');
        expect(sources.ReportsToId).toBeUndefined();
        expect(sources.Stamp).toBeUndefined();
    });

    it('feeds a column from another pasted column, and excludes one', async () => {
        const element = await wide();
        await paste(element, 'Last Name\tNote\nKara\tk(at)x.com');
        await act(element, 'sourcechange', { key: 'Email', value: 'Note' });
        expect(newRows(element)[0].Email).toBe('k(at)x.com');
        expect(marksOf(element, 0).issues.Email.actions[0].label).toBe('Use k@x.com');
        // One pasted column feeds one field: moving it leaves the old one empty.
        await act(element, 'sourcechange', { key: 'LastName', value: 'Note' });
        expect(newRows(element)[0].Email).toBeUndefined();
        expect(newRows(element)[0].LastName).toBe('k(at)x.com');
        expect(marksOf(element, 0).issues.Email).toBeUndefined();
        await act(element, 'sourcechange', { key: 'LastName', value: '' });
        expect(newRows(element)[0].LastName).toBeUndefined();
        expect(marksOf(element, 0).issues.LastName.message).toBe('c.Kilim_ImportRequired');
        expect(find(element, '.kilim-unused').textContent).toBe('Not imported: Last Name, Note');
    });

    it('gives an unlisted required field its pasted column back when the heading that took it lets it go', async () => {
        const element = await wide();
        await paste(element, 'Last Name\tCode\nKara\tA\nDemir\tB');
        const codes = () => newRows(element).map((row) => row.Code__c);
        await act(element, 'sourcechange', { key: 'Email', value: 'Code' });
        expect(codes()).toEqual([undefined, undefined]);
        await change(element, 1, 'Code__c', 'Z');
        await act(element, 'sourcechange', { key: 'Email', value: '' });
        // What was typed meanwhile stays.
        expect(codes()).toEqual(['A', 'Z']);
        expect(marksOf(element, 0).issues).toEqual({});
        expect(find(element, '.kilim-unused')).toBeNull();
    });

    it('saves the ready rows only, and keeps the others with their reason', async () => {
        const element = await wide();
        await paste(element, MIXED);
        expect(trail(element)).toEqual(['1 c.Kilim_ListAddedCount']);
        await save(element);
        const sent = JSON.parse(saveRows.mock.calls[0][0].changesJson);
        expect(sent.map((entry) => entry.values.LastName)).toEqual(['Kara']);
        expect(newRows(element)).toHaveLength(1);
        expect(marksOf(element, 0).issues.LastName).toBeDefined();
        expect(button(element, 'c.Kilim_ListCancel')).toBeDefined();
        expect(button(element, 'c.Kilim_ListSave').disabled).toBe(true);
        await save(element);
        expect(saveRows).toHaveBeenCalledTimes(1);
    });

    it('keeps a row the org refuses, with its message, as one to fix', async () => {
        saveRows.mockImplementation(({ changesJson }) =>
            Promise.resolve(JSON.parse(changesJson).map(({ key }) => ({ key, success: false, message: 'Refused by a rule' })))
        );
        const element = await wide();
        await paste(element, TWO + '\n');
        await change(element, 0, 'Code__c', 'A');
        await save(element);
        expect(marksOf(element, 0).message).toBe('Refused by a rule');
        expect(threads(element)[0].classList).toContain('kilim-thread-fix');
    });
});

const PEOPLE =
    'Last Name\tEmail\n' +
    'Kara\tmert.kara@example.com\n' +
    'Aydin\tElif.Aydin@Example.com\n' +
    'Again\tMERT.KARA@example.com\n' +
    'Nobody\t';

describe('c-kilim-related-list: duplicates', () => {
    beforeEach(() => {
        existingEmails.mockImplementation(({ emails }) => Promise.resolve(emails.filter((email) => email === 'elif.aydin@example.com')));
        saveRows.mockImplementation(({ changesJson }) =>
            Promise.resolve(JSON.parse(changesJson).map(({ key }) => ({ key, id: `id-${key}`, success: true })))
        );
    });
    afterEach(() => {
        document.body.innerHTML = '';
        jest.clearAllMocks();
    });
    const names = (element) => newRows(element).map((row) => row.LastName);
    const emailIssue = (element, index) => marksOf(element, index).issues.Email;
    const sentNames = (call) => JSON.parse(saveRows.mock.calls[call][0].changesJson).map((entry) => entry.values.LastName);

    it('asks once, in lower case, about the addresses of the imported rows', async () => {
        const element = await loaded();
        await paste(element, PEOPLE);
        expect(existingEmails).toHaveBeenCalledTimes(1);
        expect(existingEmails.mock.calls[0][0]).toEqual({
            recordId: '001000000000001',
            childObject: 'Contact',
            relationshipField: 'AccountId',
            emailField: 'Email',
            emails: ['mert.kara@example.com', 'elif.aydin@example.com']
        });
    });

    it('marks an address the record already has, and a repeat of an earlier row', async () => {
        const element = await loaded();
        await paste(element, PEOPLE);
        const actions = [
            { name: 'skip', label: 'c.Kilim_ImportSkip' },
            { name: 'keep', label: 'c.Kilim_ImportKeep' }
        ];
        expect(emailIssue(element, 0)).toBeUndefined();
        expect(emailIssue(element, 1)).toEqual({ message: 'c.Kilim_ImportDuplicateHere', asTyped: false, actions });
        expect(emailIssue(element, 2)).toEqual({ message: 'c.Kilim_ImportDuplicateRow', asTyped: false, actions });
        expect(emailIssue(element, 3)).toBeUndefined();
        expect(summary(element)).toContain('2 duplicate');
        expect(threads(element)[1].classList).toContain('kilim-thread-duplicate');
        expect(threads(element)[1].getAttribute('aria-label')).toBe('Row 2: c.Kilim_ImportStateDuplicate');
        expect(trail(element)).toEqual(['2 c.Kilim_ListAddedCount']);
    });

    it('saves no duplicate until it is decided', async () => {
        const element = await loaded();
        await paste(element, PEOPLE);
        await save(element);
        expect(sentNames(0)).toEqual(['Kara', 'Nobody']);
        expect(names(element)).toEqual(['Aydin', 'Again']);
    });

    it('still marks a repeat once the earlier row has been saved', async () => {
        const element = await loaded();
        await paste(element, PEOPLE);
        existingEmails.mockImplementation(({ emails }) => Promise.resolve(emails));
        await save(element);
        expect(emailIssue(element, 1).message).toBe('c.Kilim_ImportDuplicateHere');
    });

    it('skips a row, or adds it anyway', async () => {
        const element = await loaded();
        await paste(element, PEOPLE);
        await act(element, 'rowaction', { key: newRows(element)[1].id, name: 'skip', field: 'Email' });
        expect(names(element)).toEqual(['Kara', 'Again', 'Nobody']);
        await act(element, 'rowaction', { key: newRows(element)[1].id, name: 'keep', field: 'Email' });
        expect(emailIssue(element, 1)).toBeUndefined();
        await save(element);
        expect(sentNames(0)).toEqual(['Kara', 'Again', 'Nobody']);
    });

    it('asks again about a corrected address, and a decision holds for that address only', async () => {
        const element = await loaded();
        await paste(element, 'Last Name\tEmail\nDemir\telif.aydin(at)example.com\nAydin\telif.aydin@example.com');
        expect(emailIssue(element, 0).message).toBe('c.Kilim_ImportBadEmail');
        await act(element, 'rowaction', { key: newRows(element)[0].id, name: 'use', field: 'Email' });
        await settle();
        expect(emailIssue(element, 0).message).toBe('c.Kilim_ImportDuplicateHere');
        await act(element, 'rowaction', { key: newRows(element)[0].id, name: 'keep', field: 'Email' });
        expect(emailIssue(element, 0)).toBeUndefined();
        await change(element, 0, 'Email', 'other@example.com');
        await change(element, 0, 'Email', 'mert.kara@example.com');
        await settle();
        expect(existingEmails.mock.calls.flatMap(([args]) => args.emails)).toEqual([
            'elif.aydin@example.com',
            'other@example.com',
            'mert.kara@example.com'
        ]);
    });

    it('does not ask without a listed email column', async () => {
        const element = await loaded(listing({ columns: [COLUMNS[0]] }));
        await paste(element, 'Last Name\nKara\nKara');
        expect(existingEmails).not.toHaveBeenCalled();
        expect(marksOf(element, 1).issues).toEqual({});
    });

    it('waits for the answer before it lets a save through', async () => {
        let answer;
        existingEmails.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
        const element = await loaded();
        await paste(element, TWO);
        expect(button(element, 'c.Kilim_ListSave').disabled).toBe(true);
        await save(element);
        expect(saveRows).not.toHaveBeenCalled();
        answer([]);
        await settle();
        expect(button(element, 'c.Kilim_ListSave').disabled).toBe(false);
    });

    it('says when the check failed, and does not block saving', async () => {
        existingEmails.mockImplementation(() => Promise.reject(new Error('nope')));
        const element = await loaded();
        await paste(element, TWO);
        expect(find(element, '.kilim-unchecked').textContent).toBe('c.Kilim_ImportCheckFailed');
        await save(element);
        expect(sentNames(0)).toEqual(['Kara', 'Demir']);
    });

    it('ignores an answer about another record', async () => {
        let answer;
        existingEmails.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
        const element = await loaded();
        await paste(element, TWO);
        element.recordId = '001000000000002';
        getList.emit(listing({ rows: [] }));
        await flush();
        answer(['mert.kara@example.com']);
        await paste(element, TWO);
        expect(existingEmails).toHaveBeenCalledTimes(2);
        expect(emailIssue(element, 0)).toBeUndefined();
    });
});

describe('c-kilim-related-list: limits the org will enforce', () => {
    afterEach(() => {
        document.body.innerHTML = '';
        jest.clearAllMocks();
    });
    const SHORT = [{ ...COLUMNS[0], length: 5 }, COLUMNS[1]];
    const markOf = (element) => table(element).marks[newRows(element)[0].id];

    it('marks a value longer than its field before anything is saved, and lets the fix clear it', async () => {
        const element = await loaded(listing({ columns: SHORT }));
        await paste(element, 'Last Name\tEmail\nKaradeniz\tk@example.com');
        expect(markOf(element).issues.LastName.message).toBe('Too long: at most 5 characters');

        const { id } = newRows(element)[0];
        table(element).dispatchEvent(new CustomEvent('cellchange', { detail: { key: id, field: 'LastName', value: 'Kara' } }));
        await flush();
        expect(markOf(element).issues.LastName).toBeUndefined();
    });

    it('says what a duplicate rule blocked and offers the matching record', async () => {
        saveRows.mockImplementation(({ changesJson }) =>
            Promise.resolve(
                JSON.parse(changesJson).map(({ key }) => ({ key, success: false, message: 'Duplicate Alert', matchId: '003000000000009' }))
            )
        );
        const element = await loaded();
        await paste(element, 'Last Name\tEmail\nKara\tk@example.com');
        button(element, 'c.Kilim_ListSave').click();
        await settle();
        const mark = markOf(element);
        expect(mark.message).toBe('Duplicate Alert: a matching record already exists');
        expect(mark.actions.map((action) => action.name)).toEqual(['undo', 'openMatch']);
    });
});
