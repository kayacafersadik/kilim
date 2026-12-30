import { LightningElement, api, wire } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import { refreshApex } from '@salesforce/apex';
import { parseColourRules } from './colourRules';
import { MOST_ROWS, buildRow, columnNames, fillable, importText, matchColumns, readValue, sameEmail } from './importParser';
import LOCALE from '@salesforce/i18n/locale';
import { getRecord, notifyRecordUpdateAvailable } from 'lightning/uiRecordApi';
import getList from '@salesforce/apex/KilimRelatedListController.getList';
import saveRows from '@salesforce/apex/KilimRelatedListController.saveRows';
import existingEmails from '@salesforce/apex/KilimRelatedListController.existingEmails';
import labelNotSetUp from '@salesforce/label/c.Kilim_ListNotSetUp';
import labelLoading from '@salesforce/label/c.Kilim_ListLoading';
import labelLoadFailed from '@salesforce/label/c.Kilim_ListLoadFailed';
import labelNoEdit from '@salesforce/label/c.Kilim_ListNoEdit';
import labelTruncated from '@salesforce/label/c.Kilim_ListTruncated';
import labelChanged from '@salesforce/label/c.Kilim_ListChangedCount';
import labelAdded from '@salesforce/label/c.Kilim_ListAddedCount';
import labelDeleted from '@salesforce/label/c.Kilim_ListDeletedCount';
import labelNoChanges from '@salesforce/label/c.Kilim_ListNoChanges';
import labelSave from '@salesforce/label/c.Kilim_ListSave';
import labelCancel from '@salesforce/label/c.Kilim_ListCancel';
import labelSaving from '@salesforce/label/c.Kilim_ListSaving';
import labelSaveFailed from '@salesforce/label/c.Kilim_ListSaveFailed';
import labelDelete from '@salesforce/label/c.Kilim_ListDelete';
import labelUndo from '@salesforce/label/c.Kilim_ListUndo';
import labelPickFor from '@salesforce/label/c.Kilim_ListPickFor';
import labelClose from '@salesforce/label/c.Kilim_ListClose';
import labelPickFailed from '@salesforce/label/c.Kilim_ListPickFailed';
import labelAdd from '@salesforce/label/c.Kilim_ListAdd';
import labelAddBlocked from '@salesforce/label/c.Kilim_ListAddBlocked';
import labelTooMany from '@salesforce/label/c.Kilim_ListTooMany';
import labelImportOpen from '@salesforce/label/c.Kilim_ImportOpen';
import labelImportPaste from '@salesforce/label/c.Kilim_ImportPaste';
import labelImportFile from '@salesforce/label/c.Kilim_ImportFile';
import labelImportTooMany from '@salesforce/label/c.Kilim_ImportTooMany';
import labelImportNoRows from '@salesforce/label/c.Kilim_ImportNoRows';
import labelImportNoMatch from '@salesforce/label/c.Kilim_ImportNoMatch';
import labelImportUnreadable from '@salesforce/label/c.Kilim_ImportUnreadable';
import labelImportExtraValues from '@salesforce/label/c.Kilim_ImportExtraValues';
import labelImportColumn from '@salesforce/label/c.Kilim_ImportColumn';
import labelImportTooBig from '@salesforce/label/c.Kilim_ImportTooBig';
import labelImportLeaveUnchecked from '@salesforce/label/c.Kilim_ImportLeaveUnchecked';
import labelImportBadEmail from '@salesforce/label/c.Kilim_ImportBadEmail';
import labelImportBadNumber from '@salesforce/label/c.Kilim_ImportBadNumber';
import labelImportBadDate from '@salesforce/label/c.Kilim_ImportBadDate';
import labelImportBadCheckbox from '@salesforce/label/c.Kilim_ImportBadCheckbox';
import labelImportBadPicklist from '@salesforce/label/c.Kilim_ImportBadPicklist';
import labelImportRequired from '@salesforce/label/c.Kilim_ImportRequired';
import labelImportTooLong from '@salesforce/label/c.Kilim_ImportTooLong';
import labelDuplicateBlocked from '@salesforce/label/c.Kilim_DuplicateBlocked';
import labelOpenMatch from '@salesforce/label/c.Kilim_OpenMatch';
import labelImportUse from '@salesforce/label/c.Kilim_ImportUse';
import labelImportReady from '@salesforce/label/c.Kilim_ImportReady';
import labelImportToFix from '@salesforce/label/c.Kilim_ImportToFix';
import labelImportThread from '@salesforce/label/c.Kilim_ImportThread';
import labelImportStateReady from '@salesforce/label/c.Kilim_ImportStateReady';
import labelImportStateFix from '@salesforce/label/c.Kilim_ImportStateFix';
import labelImportUnused from '@salesforce/label/c.Kilim_ImportUnused';
import labelImportSourceFor from '@salesforce/label/c.Kilim_ImportSourceFor';
import labelImportSkipColumn from '@salesforce/label/c.Kilim_ImportSkipColumn';
import labelImportDuplicates from '@salesforce/label/c.Kilim_ImportDuplicates';
import labelImportStateDuplicate from '@salesforce/label/c.Kilim_ImportStateDuplicate';
import labelImportDuplicateHere from '@salesforce/label/c.Kilim_ImportDuplicateHere';
import labelImportDuplicateRow from '@salesforce/label/c.Kilim_ImportDuplicateRow';
import labelImportSkip from '@salesforce/label/c.Kilim_ImportSkip';
import labelImportKeep from '@salesforce/label/c.Kilim_ImportKeep';
import labelImportCheckFailed from '@salesforce/label/c.Kilim_ImportCheckFailed';

const fill = (label, value) => label.replace('{0}', () => value);
const without = (object, ...keys) => Object.fromEntries(Object.entries(object).filter(([name]) => !keys.includes(name)));
// An empty control and a field without a value are the same thing.
const same = (a, b) => (a ?? '') === (b ?? '');
// A lookup is kept as its name, to show, and beside it its id, to send.
const ID = '__id';
// The controller reads no more than this in one call.
const MOST_CHANGES = 200;
const toValues = (draft) =>
    Object.fromEntries(
        Object.entries(draft)
            .filter(([field]) => !Object.hasOwn(draft, field + ID))
            .map(([field, value]) => [field.endsWith(ID) ? field.slice(0, -ID.length) : field, value])
    );
// Why nothing was added, by the parser's code.
const IMPORT_PROBLEMS = {
    noRows: labelImportNoRows,
    noMatch: labelImportNoMatch,
    unreadable: labelImportUnreadable,
    tooMany: fill(labelImportTooMany, MOST_ROWS),
    extraValues: labelImportExtraValues
};
const VALUE_PROBLEMS = {
    email: labelImportBadEmail,
    number: labelImportBadNumber,
    date: labelImportBadDate,
    checkbox: labelImportBadCheckbox,
    picklist: labelImportBadPicklist,
    required: labelImportRequired,
    tooLong: labelImportTooLong,
    existing: labelImportDuplicateHere,
    repeat: labelImportDuplicateRow
};
// These wait for the user's decision; every other reason waits for a fix.
const DUPLICATES = ['existing', 'repeat'];
const THREAD_STATES = { ready: labelImportStateReady, fix: labelImportStateFix, duplicate: labelImportStateDuplicate };
const blank = (value) => value === undefined || value === null || value === '';
const TEXT_FILE = /\.(csv|tsv|txt)$/i;
// Far more than the row limit needs; a bigger file is not read at all.
const MOST_BYTES = 2000000;
const readFile = (file) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsText(file);
    });
const searched = (column) => (column.type === 'reference' ? { ...column, picker: true } : column);

/**
 * The child records of a record, edited in place. Changes are kept as drafts until Save; a row the platform
 * refuses keeps its draft and shows the platform's message.
 */
export default class KilimRelatedList extends NavigationMixin(LightningElement) {
    labels = { notSetUp: labelNotSetUp, loading: labelLoading, save: labelSave, cancel: labelCancel, saving: labelSaving, add: labelAdd, noChanges: labelNoChanges, close: labelClose,
        importOpen: labelImportOpen, importPaste: labelImportPaste, importFile: labelImportFile, checkFailed: labelImportCheckFailed };

    @api title;
    /** API name of the child object, such as Contact */
    @api childObject;
    /** API name of the lookup on the child object that points to this record, such as AccountId */
    @api relationshipField;
    @api maxRows = 50;
    /** Offers to delete rows, to a user who may. */
    @api allowDelete = false;
    /** Offers to add rows, to a user who may. */
    @api allowAdd = false;
    /** "Field: value=tone, value=tone; Field2: ..." fills the cells that hold a value with a Kilim tone. */
    @api colourRules;

    _recordId;
    _fields;
    fieldNames = [];
    listing;
    /** Rows that were shown and that the last read no longer returned; kept while something is unsaved in them. */
    held = [];
    loadError;
    wiredList;
    /** { rowId: { field: value } } */
    drafts = {};
    /** { rowId: true }: rows to delete on Save */
    deletions = {};
    /** [{ key, values, source }]: rows to create on Save, the newest first; "source" only on imported rows */
    added = [];
    addedCount = 0;
    /** { rowId or new row key: message } */
    failures = {};
    /** By row, the record a duplicate rule matched the refused row with. */
    matches = {};
    saveError;
    /** Set when Save was pressed with more changes than one call takes. */
    overLimit = false;
    /** { key, column, value, title }: the lookup being searched */
    picking;
    /** [{ id, nameField }]: chosen records whose names are still to be read, the one being read first */
    awaiting = [];
    pendingId;
    /** { id: name } of the records already read */
    names = {};
    nameFields = [];
    pickError;
    /** Set while a save runs; another record forgets it. */
    saving;
    /** { problem }: the open drop area for paste or import */
    importing;
    /** { address: true }: addresses, in lower case, that a child of this record already has */
    known = {};
    /** { address: true }: addresses the org has been asked about; not shown */
    asked = {};
    /** How many duplicate checks are still out; Save waits for them. */
    checking = 0;
    checkFailed = false;
    /** Answers that belong to another record are dropped with this. */
    checks = {};

    @api
    get recordId() {
        return this._recordId;
    }
    set recordId(value) {
        if (value === this._recordId) {
            return;
        }
        // Nothing typed on one record may reach another.
        this._recordId = value;
        this.listing = undefined;
        this.loadError = undefined;
        this.saving = undefined;
        this.discard();
    }

    /** Field API names, comma separated */
    @api
    get fields() {
        return this._fields;
    }
    set fields(value) {
        this._fields = value;
        this.fieldNames = String(value || '')
            .split(',')
            .map((name) => name.trim())
            .filter(Boolean);
    }

    @wire(getList, {
        recordId: '$recordId',
        childObject: '$childObject',
        relationshipField: '$relationshipField',
        fieldNames: '$fieldNames',
        maxRows: '$maxRows'
    })
    wired(result) {
        this.wiredList = result;
        const { data, error } = result;
        if (data) {
            const read = new Set(data.rows.map((row) => row.id));
            this.held = this.listedRows.filter((row) => !read.has(row.id));
            this.listing = data;
            this.loadError = undefined;
        } else if (error) {
            this.listing = undefined;
            this.loadError = error.body?.message || labelLoadFailed;
        }
    }

    /** The names of the records just chosen, one at a time; the search only gives their ids. */
    @wire(getRecord, { recordId: '$pendingId', fields: '$nameFields' })
    wiredName({ data, error }) {
        if (!this.pendingId || (!data && !error) || (data && data.id !== this.pendingId)) {
            return;
        }
        const [{ id, nameField }, ...rest] = this.awaiting;
        const name = data?.fields?.[nameField.slice(nameField.indexOf('.') + 1)]?.value;
        if (name) {
            this.names[id] = name;
        }
        this.awaiting = rest;
        this.readName();
        this.showName(id, name ?? id);
        if (this.picking?.chosen === id) {
            this.closePicker();
        }
    }

    readName() {
        const [next] = this.awaiting;
        this.pendingId = next?.id;
        this.nameFields = next ? [next.nameField] : [];
    }

    /** Writes a name wherever its record was chosen. Only the shown text changes, never what is unsaved. */
    showName(id, name) {
        const named = (values) =>
            Object.fromEntries(
                Object.entries(values).map(([field, value]) => [field, values[field + ID] === id ? name : value])
            );
        this.drafts = Object.fromEntries(Object.entries(this.drafts).map(([row, draft]) => [row, named(draft)]));
        this.added = this.added.map((row) => ({ ...row, values: named(row.values) }));
        this.held = this.held.map(named);
    }

    /** A refused change must stay in sight, even when its row has left the newest records. */
    get listedRows() {
        const unsaved = (id) => this.drafts[id] || this.deletions[id] || this.failures[id];
        return [...(this.listing?.rows || []), ...this.held.filter((row) => unsaved(row.id))];
    }
    get columns() {
        const rules = parseColourRules(this.colourRules, this.listing.columns.map((column) => column.key));
        const names = this.pastedNames;
        return this.listing.columns.map((column) => {
            const shown = rules[column.key] ? { ...searched(column), tones: rules[column.key] } : searched(column);
            return names.length && fillable(column) ? { ...shown, source: this.sourceOf(column, names) } : shown;
        });
    }

    /** The listed columns and the ones only a new row asks for. */
    get newRowColumns() {
        return [...this.listing.columns, ...(this.listing.requiredColumns || [])];
    }
    /** New rows that came from a paste or a file, in the order shown. */
    get importedRows() {
        return this.added.filter((row) => row.source);
    }
    get pastedNames() {
        return [...new Set(this.importedRows.flatMap((row) => row.source.names).filter(Boolean))];
    }
    sourceOf(column, names) {
        const fed = this.importedRows.find((row) => Object.hasOwn(row.source.feeds, column.key));
        return {
            label: fill(labelImportSourceFor, column.label),
            value: fed ? fed.source.names[fed.source.feeds[column.key]] : '',
            options: [{ label: labelImportSkipColumn, value: '' }, ...names.map((name) => ({ label: name, value: name }))]
        };
    }
    get unused() {
        const names = this.pastedNames.filter(
            (name) => !this.importedRows.some(({ source }) => Object.values(source.feeds).includes(source.names.indexOf(name)))
        );
        return names.length ? fill(labelImportUnused, names.join(', ')) : undefined;
    }

    /** The listed email field that duplicates are told by; without one there is no warning. */
    get emailColumn() {
        return this.listing.columns.find((column) => column.email && column.createable);
    }
    /** The address of an imported row, to compare; none while it cannot be read. */
    addressOf({ values, source }) {
        const column = this.emailColumn;
        return column && !source.issues[column.key] ? sameEmail(values[column.key]) : '';
    }
    /** { key: 'existing' | 'repeat' }: imported rows that would make a duplicate and are not yet accepted. */
    get duplicates() {
        const found = {};
        const earlier = new Set();
        [...this.importedRows]
            .sort((first, second) => first.source.order - second.source.order)
            .forEach((row) => {
                const address = this.addressOf(row);
                if (!address) {
                    return;
                }
                const reason = (this.known[address] && 'existing') || (earlier.has(address) && 'repeat');
                earlier.add(address);
                if (reason && row.source.keep !== address) {
                    found[row.key] = reason;
                }
            });
        return found;
    }

    /** Asks the org about the addresses it has not been asked about. Nothing is written. */
    async checkDuplicates() {
        const addresses = [
            ...new Set(this.importedRows.map((row) => this.addressOf(row)).filter((address) => address && !this.asked[address]))
        ];
        if (!addresses.length) {
            return;
        }
        addresses.forEach((address) => {
            this.asked[address] = true;
        });
        const run = this.checks;
        this.checking += 1;
        this.checkFailed = false;
        try {
            const found = await existingEmails({
                recordId: this.recordId,
                childObject: this.childObject,
                relationshipField: this.relationshipField,
                emailField: this.emailColumn.key,
                emails: addresses
            });
            if (this.checks !== run) {
                return;
            }
            this.known = { ...this.known, ...Object.fromEntries(addresses.map((address) => [address, found.includes(address)])) };
        } catch {
            if (this.checks !== run) {
                return;
            }
            // Asked again with the next change.
            addresses.forEach((address) => delete this.asked[address]);
            this.checkFailed = true;
        }
        this.checking -= 1;
    }

    forgetAddresses() {
        this.checks = {};
        this.known = {};
        this.asked = {};
        this.checking = 0;
        this.checkFailed = false;
    }

    /** What the save created is on the record now, and what it deleted is not: ask again. */
    recheck(created) {
        const saved = created.filter((row) => row.source).map((row) => this.addressOf(row)).filter(Boolean);
        this.known = { ...this.known, ...Object.fromEntries(saved.map((address) => [address, true])) };
        this.asked = {};
        this.checkDuplicates();
    }

    /**
     * What stands in the way of an imported row: what could not be read, required values still missing, and a
     * duplicate not yet decided.
     */
    issuesOf(row, duplicates = this.duplicates) {
        const { key, values, source } = row;
        const missing = this.newRowColumns
            .filter((column) => column.required && column.createable && column.type !== 'checkbox' && blank(values[column.key]))
            .map((column) => [column.key, { reason: 'required' }]);
        const long = this.newRowColumns
            .filter((column) => column.length && String(values[column.key] ?? '').length > column.length)
            .map((column) => [column.key, { reason: 'tooLong' }]);
        const duplicate = duplicates[key] ? { [this.emailColumn.key]: { reason: duplicates[key] } } : {};
        return { ...source.issues, ...Object.fromEntries([...missing, ...long]), ...duplicate };
    }
    /** As the table shows them: the reason in words, and the correction where one is offered. */
    shownIssues(row, duplicates) {
        return Object.fromEntries(
            Object.entries(this.issuesOf(row, duplicates)).map(([field, { reason, suggestion }]) => {
                const limit = reason === 'tooLong' && this.newRowColumns.find((column) => column.key === field).length;
                const issue = { message: fill(VALUE_PROBLEMS[reason], String(limit || row.values[field])) };
                if (reason !== 'required') {
                    // Only its own words fit a number or date input; what was typed stays in a text input.
                    issue.asTyped = reason === 'number' || reason === 'date';
                }
                if (suggestion) {
                    issue.actions = [{ name: 'use', label: fill(labelImportUse, suggestion) }];
                } else if (reason === 'checkbox') {
                    // The box already looks unchecked, so pressing it would answer yes.
                    issue.actions = [{ name: 'no', label: labelImportLeaveUnchecked }];
                } else if (DUPLICATES.includes(reason)) {
                    issue.actions = [
                        { name: 'skip', label: labelImportSkip },
                        { name: 'keep', label: labelImportKeep }
                    ];
                }
                return [field, issue];
            })
        );
    }
    /** 'ready', 'fix' or 'duplicate' */
    stateOf(row, duplicates) {
        const reasons = Object.values(this.issuesOf(row, duplicates)).map((issue) => issue.reason);
        if (this.failures[row.key] || reasons.some((reason) => !DUPLICATES.includes(reason))) {
            return 'fix';
        }
        return reasons.length ? 'duplicate' : 'ready';
    }
    /** A row added by hand is the org's to judge; an imported one waits until nothing is marked in it. */
    isReady(row, duplicates) {
        return !row.source || !Object.keys(this.issuesOf(row, duplicates)).length;
    }
    get readyRows() {
        const duplicates = this.duplicates;
        return this.added.filter((row) => this.isReady(row, duplicates));
    }

    /** One thread for each pasted row. */
    get loom() {
        const rows = this.importedRows;
        if (!rows.length) {
            return undefined;
        }
        const duplicates = this.duplicates;
        const states = rows.map((row) => this.stateOf(row, duplicates));
        const count = (state, label) => {
            const found = states.filter((item) => item === state).length;
            return found ? fill(label, found) : undefined;
        };
        return {
            count: [count('ready', labelImportReady), count('fix', labelImportToFix), count('duplicate', labelImportDuplicates)]
                .filter(Boolean)
                .join(' · '),
            threads: rows.map((row, index) => ({
                key: row.key,
                className: `kilim-thread kilim-thread-${states[index]}`,
                label: fill(labelImportThread, index + 1).replace('{1}', () => THREAD_STATES[states[index]])
            }))
        };
    }
    get matchingInfo() {
        return { primaryField: { fieldPath: this.picking.column.targetNameField } };
    }
    get displayInfo() {
        return { primaryField: this.picking.column.targetNameField };
    }

    handleCellEdit(event) {
        const { key, field, row } = event.detail;
        const column = [...this.listing.columns, ...(this.listing.requiredColumns || [])].find((item) => item.key === field);
        const [first] = this.listing.columns;
        const title = fill(labelPickFor, column.label).replace('{1}', () => row[first.key] || this.listing.label);
        this.pickError = undefined;
        this.picking = { key, column, value: row[field + ID], title };
        this.focusPicker = true;
    }

    handlePick(event) {
        const { recordId } = event.detail;
        const { key, column } = this.picking;
        if (!recordId) {
            this.picking.chosen = undefined;
            this.choose(key, column, null, null);
            return;
        }
        // The id is the change; it is kept at once, so closing or saving cannot lose it.
        const known = this.names[recordId];
        this.picking.chosen = recordId;
        this.choose(key, column, recordId, known ?? '…');
        if (known) {
            this.closePicker();
        } else if (!this.awaiting.some((waiting) => waiting.id === recordId)) {
            this.awaiting = [...this.awaiting, { id: recordId, nameField: `${column.target}.${column.targetNameField}` }];
            if (this.awaiting.length === 1) {
                this.readName();
            }
        }
    }

    handlePickError() {
        this.pickError = labelPickFailed;
    }

    choose(key, column, id, name) {
        this.change(key, { [column.key]: name, [column.key + ID]: id });
    }

    closePicker() {
        const { key, column } = this.picking;
        this.picking = undefined;
        this.template.querySelector('c-kilim-data-list')?.focusCell(key, column.key);
    }

    renderedCallback() {
        if (this.focusPicker) {
            this.focusPicker = false;
            this.focusSearch();
        }
        if (this.focusPaste) {
            this.focusPaste = false;
            this.template.querySelector('textarea.kilim-paste')?.focus();
        }
        if (this.focusAdd) {
            this.focusAdd = false;
            this.template.querySelector('lightning-button.kilim-add')?.focus?.();
        }
        if (this.focusImport) {
            this.focusImport = false;
            this.template.querySelector('lightning-button.kilim-import-open')?.focus?.();
        }
        if (this.newRow) {
            const key = this.newRow;
            this.newRow = undefined;
            this.template.querySelector('c-kilim-data-list')?.focusRow(key);
        }
        if (this.focusFirst) {
            this.focusFirst = false;
            const [row] = this.rows;
            const [column] = this.listing.columns;
            if (row) {
                this.template.querySelector('c-kilim-data-list')?.focusCell(row.id, column.key);
            }
        }
    }

    /** A search that was just created takes the focus only once it says it is ready. */
    focusSearch() {
        this.template.querySelector('lightning-record-picker')?.focus?.();
    }

    /** As a list, so that another cell gets a search of its own. */
    get searches() {
        return this.picking ? [{ ...this.picking, id: `${this.picking.key}:${this.picking.column.key}` }] : [];
    }

    get notSetUp() {
        return !this.childObject || !this.relationshipField;
    }
    get loading() {
        return !this.listing && !this.loadError;
    }
    get heading() {
        return this.title || this.listing.label;
    }
    get notices() {
        const notices = [];
        if (!this.listing.canEdit) {
            notices.push(fill(labelNoEdit, this.listing.label));
        }
        if (this.listing.truncated) {
            notices.push(fill(labelTruncated, this.listing.rows.length));
        }
        if (this.allowAdd && this.listing.addBlockedBy) {
            notices.push(fill(labelAddBlocked, this.listing.addBlockedBy));
        }
        return notices;
    }
    get offersAdd() {
        return Boolean(this.allowAdd && (this.listing.canCreate || this.listing.addBlockedBy));
    }
    get addDisabled() {
        return this.busy || !this.listing.canCreate;
    }
    /** New, changed and deleted rows: what the next Save carries. */
    get pending() {
        return this.added.length + new Set([...Object.keys(this.drafts), ...Object.keys(this.deletions)]).size;
    }
    get rows() {
        return [
            ...this.added.map(({ key, values }) => ({ id: key, ...values })),
            ...this.listedRows.map((row) => ({ ...row, ...this.drafts[row.id] }))
        ];
    }
    /** What Save will write, one band per kind. */
    get trail() {
        const changed = Object.keys(this.drafts).filter((id) => !this.deletions[id]).length;
        return [
            { key: 'changed', count: changed, label: labelChanged, tone: 'saffron' },
            { key: 'added', count: this.readyRows.length, label: labelAdded, tone: 'green' },
            { key: 'deleted', count: Object.keys(this.deletions).length, label: labelDeleted, tone: 'madder' }
        ]
            .filter(({ count }) => count)
            .map((kind) => ({ ...kind, className: `kilim-seg kilim-tone-${kind.tone}`, style: `flex-grow: ${kind.count}` }));
    }
    /** Shown only while there is still too much to save. */
    get limitMessage() {
        return this.overLimit && this.pending > MOST_CHANGES ? fill(labelTooMany, MOST_CHANGES) : undefined;
    }
    get dirty() {
        return this.pending > 0;
    }
    /** Nothing is ready to be written, though something is unsaved. */
    get saveDisabled() {
        return this.busy || this.checking > 0 || !this.trail.length;
    }
    get clean() {
        return !this.dirty;
    }
    get showsTrail() {
        return this.dirty || this.listing.canEdit || this.offersAdd || Boolean(this.allowDelete && this.listing.canDelete);
    }
    /** Says on the row why the org refused it, and offers the record a duplicate rule matched it with. */
    markRefused(mark, key) {
        if (!this.failures[key]) {
            return;
        }
        mark.message = this.failures[key];
        if (this.matches[key]) {
            mark.message = fill(labelDuplicateBlocked, this.failures[key]);
            mark.actions = [...(mark.actions || []), { name: 'openMatch', label: labelOpenMatch }];
        }
    }

    get busy() {
        return Boolean(this.saving);
    }
    get marks() {
        const offersDelete = this.allowDelete && this.listing.canDelete;
        const duplicates = this.duplicates;
        const added = this.added.map((row) => {
            const { key } = row;
            const mark = { state: 'added', actions: [{ name: 'undo', label: labelUndo }] };
            if (row.source) {
                mark.issues = this.shownIssues(row, duplicates);
            }
            if (this.listing.requiredColumns?.length) {
                mark.extra = this.listing.requiredColumns.map(searched);
            }
            this.markRefused(mark, key);
            return [key, mark];
        });
        const listed = this.listedRows.map((row) => {
                const mark = {};
                const draft = this.drafts[row.id];
                if (this.deletions[row.id]) {
                    mark.state = 'deleted';
                } else if (draft) {
                    mark.state = 'changed';
                    mark.was = Object.fromEntries(
                        Object.keys(draft)
                            .filter((field) => !field.endsWith(ID))
                            .map((field) => [field, row[field]])
                    );
                }
                if (mark.state) {
                    mark.actions = [{ name: 'undo', label: labelUndo }];
                } else if (offersDelete) {
                    mark.actions = [{ name: 'delete', label: labelDelete }];
                }
                this.markRefused(mark, row.id);
                return [row.id, Object.fromEntries(Object.entries(mark).filter(([, value]) => value !== undefined))];
        });
        return Object.fromEntries([...added, ...listed]);
    }

    handleAdd() {
        this.addedCount += 1;
        this.added = [{ key: `new-${this.addedCount}`, values: {} }, ...this.added];
        this.newRow = `new-${this.addedCount}`;
    }

    openImport() {
        this.importing = {};
        this.focusPaste = true;
    }

    closeImport() {
        this.importing = undefined;
        this.focusImport = true;
    }

    /** Escape closes the panel only: a modal or a console around the page must not close with it. */
    handleImportKey(event) {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            this.closeImport();
        }
    }

    /** Cancel takes its own button away, so the focus is given a place to go. */
    handleCancel() {
        this.discard();
        if (this.offersAdd && !this.addDisabled) {
            this.focusAdd = true;
        } else {
            this.focusFirst = true;
        }
    }

    handlePaste(event) {
        const text = event.clipboardData?.getData('text/plain');
        // Without the text the paste lands in the box, and its change brings it here.
        if (text) {
            event.preventDefault();
            this.addImported(text);
        }
    }

    handlePasteChange(event) {
        const { value } = event.target;
        event.target.value = '';
        if (value.trim()) {
            this.addImported(value);
        }
    }

    handleDragOver(event) {
        event.preventDefault();
    }

    handleDrop(event) {
        event.preventDefault();
        const [file] = event.dataTransfer.files;
        if (file) {
            this.importFile(file);
            return;
        }
        const text = event.dataTransfer.getData('text/plain');
        if (text) {
            this.addImported(text);
        }
    }

    handleFile(event) {
        const [file] = event.target.files;
        // The same file may be chosen again.
        event.target.value = '';
        if (file) {
            this.importFile(file);
        }
    }

    async importFile(file) {
        const area = this.importing;
        let text;
        if (TEXT_FILE.test(file.name) && file.size > MOST_BYTES) {
            this.importing = { problem: fill(labelImportTooBig, MOST_BYTES / 1000000) };
            return;
        }
        if (TEXT_FILE.test(file.name)) {
            try {
                text = await readFile(file);
            } catch {
                text = undefined;
            }
        }
        // Another record, Cancel or Close while the file was read: what was read belongs nowhere.
        if (this.importing !== area) {
            return;
        }
        if (text === undefined) {
            this.importing = { problem: IMPORT_PROBLEMS.unreadable };
            return;
        }
        this.addImported(text);
    }

    /** One new row for each line of the text, or none and the reason. Nothing is written. */
    addImported(text) {
        if (this.busy || !this.importing) {
            return;
        }
        const columns = [...this.listing.columns, ...(this.listing.requiredColumns || [])];
        const { error, row, headings, lines, feeds } = importText(text, { columns, locale: LOCALE, pending: this.pending });
        if (error) {
            this.importing = { problem: fill(IMPORT_PROBLEMS[error], row) };
            return;
        }
        const names = columnNames(headings, lines, labelImportColumn);
        const rows = lines.map((line) => {
            const { values, issues } = buildRow(line, columns, feeds, LOCALE);
            this.addedCount += 1;
            return { key: `new-${this.addedCount}`, values, source: { order: this.addedCount, headings, names, line, feeds, issues } };
        });
        this.added = [...rows, ...this.added];
        this.importing = undefined;
        this.checkDuplicates();
    }

    handleRowAction(event) {
        const { key, name, field } = event.detail;
        if (this.busy) {
            return;
        }
        if (name === 'openMatch') {
            // A new tab: leaving the page would lose the rows that are not saved yet.
            const page = { type: 'standard__recordPage', attributes: { recordId: this.matches[key], actionName: 'view' } };
            this[NavigationMixin.GenerateUrl](page).then((url) => window.open(url, '_blank', 'noopener'));
            return;
        }
        if (this.picking?.key === key) {
            this.picking = undefined;
        }
        if (name === 'delete') {
            this.deletions = { ...this.deletions, [key]: true };
        } else if (name === 'undo') {
            // A new row goes away with its buttons.
            this.focusAdd = this.added.some((row) => row.key === key);
            this.deletions = without(this.deletions, key);
            this.drafts = without(this.drafts, key);
            this.added = this.added.filter((row) => row.key !== key);
        } else if (name === 'use') {
            const suggestion = this.added.find((row) => row.key === key)?.source?.issues[field]?.suggestion;
            if (suggestion) {
                this.change(key, { [field]: suggestion });
            }
        } else if (name === 'no') {
            this.change(key, { [field]: false });
        } else if (name === 'skip') {
            this.added = this.added.filter((row) => row.key !== key);
        } else if (name === 'keep') {
            // The decision is about this address; another one is asked about again.
            this.added = this.added.map((row) =>
                row.key === key ? { ...row, source: { ...row.source, keep: this.addressOf(row) } } : row
            );
        } else if (name === 'revert') {
            const draft = { ...this.drafts[key] };
            delete draft[field];
            delete draft[field + ID];
            this.setDraft(key, draft);
        }
        this.failures = without(this.failures, key);
    }

    handleCellChange(event) {
        const { key, field, value } = event.detail;
        this.change(key, { [field]: value });
    }

    /** Takes new values of one row; a value equal to the saved one is no change. */
    change(key, values) {
        this.failures = without(this.failures, key);
        if (this.added.some((row) => row.key === key)) {
            this.added = this.added.map((row) => (row.key === key ? this.changedRow(row, values) : row));
            this.checkDuplicates();
            return;
        }
        const original = this.listedRows.find((row) => row.id === key);
        if (!original) {
            return;
        }
        // A field being saved stays as typed until the answer says what the saved value is.
        const sent = this.sending?.[key] || {};
        const settled = Object.keys(values).filter((field) => !Object.hasOwn(sent, field));
        this.setDraft(key, this.unsavedOf({ ...this.drafts[key], ...values }, original, settled));
    }

    /** A new row with new values; in an imported one, a value typed as text is read the way the paste was. */
    changedRow(row, changes) {
        const values = { ...row.values, ...changes };
        if (!row.source) {
            return { ...row, values };
        }
        const issues = { ...row.source.issues };
        this.newRowColumns
            .filter((column) => Object.hasOwn(changes, column.key))
            .forEach((column) => {
                const had = issues[column.key];
                delete issues[column.key];
                // A date or number input already gives the value in the form that is sent.
                if ((had || column.email) && column.type !== 'reference' && typeof changes[column.key] === 'string') {
                    const { value, reason, suggestion } = readValue(column, changes[column.key], LOCALE);
                    values[column.key] = value;
                    if (reason) {
                        issues[column.key] = { reason, suggestion };
                    }
                }
            });
        return { ...row, values, source: { ...row.source, issues } };
    }

    /** Feeds a field of the imported rows from another pasted column, or from none. */
    handleSourceChange(event) {
        const { key, value } = event.detail;
        const column = this.newRowColumns.find((item) => item.key === key);
        if (this.busy || !column) {
            return;
        }
        this.added = this.added.map((row) => {
            const index = value ? row.source?.names.indexOf(value) : undefined;
            if (!row.source || index < 0) {
                return row;
            }
            const feeds = { ...row.source.feeds };
            const values = { ...row.values };
            const issues = { ...row.source.issues };
            // One pasted column feeds one field.
            [key, ...Object.keys(feeds).filter((field) => feeds[field] === index)].forEach((field) => {
                delete feeds[field];
                delete values[field];
                delete issues[field];
            });
            if (value) {
                feeds[key] = index;
                const read = buildRow(row.source.line, [column], { [key]: index }, LOCALE);
                Object.assign(values, read.values);
                Object.assign(issues, read.issues);
            }
            // An unlisted required field has no heading of its own: its column comes back when it is free again.
            const required = this.listing.requiredColumns || [];
            Object.entries(matchColumns(row.source.headings, required, LOCALE)).forEach(([field, at]) => {
                if (Object.hasOwn(feeds, field) || Object.values(feeds).includes(at)) {
                    return;
                }
                feeds[field] = at;
                if (blank(values[field])) {
                    const read = buildRow(row.source.line, required, { [field]: at }, LOCALE);
                    Object.assign(values, read.values);
                    Object.assign(issues, read.issues);
                }
            });
            return { ...row, values, source: { ...row.source, feeds, issues } };
        });
        this.failures = without(this.failures, ...this.importedRows.map((row) => row.key));
        this.checkDuplicates();
    }

    handleThread(event) {
        this.template.querySelector('c-kilim-data-list')?.focusRow(event.currentTarget.dataset.key);
    }

    /** The draft without the fields that equal the saved values. */
    unsavedOf(draft, saved, fields = Object.keys(draft)) {
        const rest = { ...draft };
        fields.forEach((field) => {
            // A lookup is compared by its id: two records may share a name.
            const by = Object.hasOwn(draft, field + ID) ? field + ID : field;
            if (Object.hasOwn(draft, by) && same(draft[by], saved[by])) {
                delete rest[field];
                delete rest[by];
            }
        });
        return rest;
    }

    /** After a save that did not take a row, a value equal to the saved one is no change again. */
    tidy(ids) {
        ids.forEach((id) => {
            const original = this.listedRows.find((row) => row.id === id);
            if (!original || !this.drafts[id]) {
                return;
            }
            this.setDraft(id, this.unsavedOf(this.drafts[id], original));
            if (!this.drafts[id] && !this.deletions[id]) {
                this.failures = without(this.failures, id);
            }
        });
    }

    setDraft(id, draft) {
        const drafts = { ...this.drafts, [id]: draft };
        if (Object.keys(draft).length === 0) {
            delete drafts[id];
        }
        this.drafts = drafts;
    }

    discard() {
        this.picking = undefined;
        this.awaiting = [];
        this.readName();
        this.sending = undefined;
        this.held = [];
        this.drafts = {};
        this.deletions = {};
        this.added = [];
        this.importing = undefined;
        this.forgetAddresses();
        this.failures = {};
        this.saveError = undefined;
        this.overLimit = false;
    }

    async handleSave() {
        if (this.busy || this.checking || !this.dirty) {
            return;
        }
        this.picking = undefined;
        this.saveError = undefined;
        const sent = this.drafts;
        const removals = this.deletions;
        // Imported rows that still have something marked stay where they are.
        const created = this.readyRows;
        const filled = (values) => Object.fromEntries(Object.entries(values).filter(([, value]) => (value ?? '') !== ''));
        const changes = [
            ...created.map(({ key, values }) => ({ key, values: filled(toValues(values)) })),
            ...Object.entries(sent)
                .filter(([id]) => !removals[id])
                .map(([id, values]) => ({ id, values: toValues(values) })),
            ...Object.keys(removals).map((id) => ({ id, delete: true }))
        ];
        this.overLimit = changes.length > MOST_CHANGES;
        if (this.overLimit || !changes.length) {
            return;
        }
        const run = {};
        this.saving = run;
        this.sending = sent;
        try {
            const results = await saveRows({
                recordId: this.recordId,
                childObject: this.childObject,
                relationshipField: this.relationshipField,
                changesJson: JSON.stringify(changes)
            });
            if (this.saving !== run) {
                return;
            }
            const refused = results.filter((row) => !row.success);
            this.failures = Object.fromEntries(refused.map((row) => [row.key || row.id, row.message]));
            this.matches = Object.fromEntries(refused.map((row) => [row.key || row.id, row.matchId]));
            const succeeded = results.filter((row) => row.success);
            const saved = succeeded.filter((row) => !row.key).map((row) => row.id);
            if (succeeded.length) {
                // Read the new values before the drafts go, so the old ones never come back into view.
                await this.reload();
                if (this.saving !== run) {
                    return;
                }
                this.keepSent(saved.filter((id) => !removals[id]), sent);
                saved.forEach((id) => {
                    if (removals[id]) {
                        this.deletions = without(this.deletions, id);
                        this.drafts = without(this.drafts, id);
                    } else {
                        this.dropSaved(id, sent[id]);
                    }
                });
                const done = new Set(succeeded.map((row) => row.key).filter(Boolean));
                succeeded.filter((row) => row.key).forEach((row) => this.dropCreated(row, created));
                this.recheck(created.filter((row) => done.has(row.key)));
                // A deleted record must not be read again.
                const changed = succeeded.map((row) => row.id).filter((id) => !removals[id]);
                notifyRecordUpdateAvailable([...changed, this.recordId].map((recordId) => ({ recordId })));
            }
            this.sending = undefined;
            this.tidy(refused.map((row) => row.id).filter(Boolean));
        } catch (error) {
            if (this.saving === run) {
                this.sending = undefined;
                this.tidy(Object.keys(sent));
                this.saveError = error.body?.message || labelSaveFailed;
            }
        }
        if (this.saving === run) {
            this.saving = undefined;
            // A search opened while saving may belong to a row that is gone or now has its own id.
            if (this.picking && !this.rows.some((row) => row.id === this.picking.key)) {
                this.picking = undefined;
            }
        }
    }

    async reload() {
        try {
            await refreshApex(this.wiredList);
        } catch {
            // The save stands; the wire shows why the list could not be read.
        }
    }

    /** A saved row that the reload left out is shown with what was sent, which is now its saved value. */
    keepSent(ids, sent) {
        const saved = new Set(ids);
        this.held = this.held.map((row) => (saved.has(row.id) ? { ...row, ...sent[row.id] } : row));
        Object.entries(this.names).forEach(([id, name]) => this.showName(id, name));
    }

    /** Removes a new row that now exists; what was typed into it while the save ran becomes its draft. */
    dropCreated({ key, id }, sent) {
        const before = sent.find((row) => row.key === key).values;
        const now = this.added.find((row) => row.key === key)?.values || {};
        this.added = this.added.filter((row) => row.key !== key);
        // A lookup is the same value when its id is, whatever name it shows by now.
        const by = (field) => (Object.hasOwn(now, field + ID) ? field + ID : field);
        const later = Object.fromEntries(Object.entries(now).filter(([field]) => !same(now[by(field)], before[by(field)])));
        this.setDraft(id, later);
    }

    /** Removes what was sent; a value typed while the save ran stays a draft. */
    dropSaved(id, values) {
        const draft = { ...this.drafts[id] };
        Object.keys(values).forEach((field) => {
            // A lookup is the same change when its id is, whatever name it shows by now.
            const by = Object.hasOwn(values, field + ID) ? field + ID : field;
            if (draft[by] === values[by]) {
                delete draft[field];
                delete draft[by];
            }
        });
        this.setDraft(id, draft);
    }
}
