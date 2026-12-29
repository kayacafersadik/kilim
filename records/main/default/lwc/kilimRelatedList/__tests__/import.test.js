import { createElement } from 'lwc';
import KilimRelatedList from 'c/kilimRelatedList';
import getList from '@salesforce/apex/KilimRelatedListController.getList';
import saveRows from '@salesforce/apex/KilimRelatedListController.saveRows';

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
jest.mock('@salesforce/i18n/locale', () => ({ default: 'en-US' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_ImportTooMany', () => ({ default: 'No more than {0} rows.' }), { virtual: true });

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
