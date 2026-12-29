import { LightningElement, api } from 'lwc';
import LOCALE from '@salesforce/i18n/locale';
import { formatDate, formatDateTime, formatNumber, toTime, toneOf } from 'c/kilimFormat';
import labelRecords from '@salesforce/label/c.Kilim_Records';
import labelNoRecords from '@salesforce/label/c.Kilim_NoRecords';
import labelSelectAll from '@salesforce/label/c.Kilim_SelectAll';
import labelSelectRow from '@salesforce/label/c.Kilim_SelectRow';
import labelOpenRow from '@salesforce/label/c.Kilim_OpenRow';
import labelEditCell from '@salesforce/label/c.Kilim_EditCell';
import labelUndoCell from '@salesforce/label/c.Kilim_UndoCell';
import labelRowActions from '@salesforce/label/c.Kilim_RowActions';
import labelChecked from '@salesforce/label/c.Kilim_Checked';
import labelUnchecked from '@salesforce/label/c.Kilim_Unchecked';
import labelSortBy from '@salesforce/label/c.Kilim_SortBy';
import labelSortDirection from '@salesforce/label/c.Kilim_SortDirection';
import labelChanged from '@salesforce/label/c.Kilim_Changed';
import labelNew from '@salesforce/label/c.Kilim_New';
import labelNewRecord from '@salesforce/label/c.Kilim_NewRecord';
import labelToFix from '@salesforce/label/c.Kilim_ToFix';
import labelRecordNotSaved from '@salesforce/label/c.Kilim_RecordNotSaved';

const isBlank = (value) => value === undefined || value === null || value === '';

const COMPARE = {
    number: (a, b) => Number(a) - Number(b),
    date: (a, b) => toTime(a) - toTime(b),
    text: (a, b) => String(a).localeCompare(String(b), LOCALE, { numeric: true })
};
COMPARE.badge = COMPARE.text;
COMPARE.datetime = COMPARE.date;

const FORMATS = { number: formatNumber, date: formatDate, datetime: formatDateTime };

// What an editable column of each type is edited with; any other type is edited as text.
const EDITORS = { number: 'number', date: 'date', checkbox: 'checkbox', picklist: 'picklist' };

/** The value a control holds: null when empty, a number or a boolean where the column says so. */
function valueOf(control, type) {
    if (type === 'checkbox') {
        return control.checked;
    }
    if (control.value === '') {
        return null;
    }
    // A number that could not be read stands in a text input and stays text.
    return type === 'number' && control.type !== 'text' ? Number(control.value) : control.value;
}

function format(value, type) {
    if (isBlank(value)) {
        return '';
    }
    return (FORMATS[type] || String)(value);
}

/**
 * A dense, sortable table. Where its own width is narrow, each row becomes a card: the first column is its title,
 * with the state of a marked row beside it, and a choice takes the place of the sort buttons in the headings.
 * A badge column with "fill" colours the whole cell; with "options" too it is a picker that fires a cancelable
 * "cellchange" { key, field, value, row }. The rows are not changed here: pass new "rows".
 * A column with "editable" (not a badge) has a control in each cell that fires the same "cellchange"; an empty control
 * gives null. In a clickable list the first cell stays the button that opens the row.
 * Fires "rowclick" { key, row } when "clickable", and "selectionchange" { selectedKeys, keptKeys } when "selectable".
 *
 * "marks" shows what is not saved yet. A cell with a saved value in "was" shows it as a button that fires
 * "rowaction" { key, name: 'revert', field }; a "deleted" row is struck and has no controls; "actions" are buttons
 * at the end of the row that fire "rowaction" { key, name }. An "added" row stays on top, has controls in the
 * columns marked "createable", and asks for its "extra" columns in a line under it; they fire "cellchange" too.
 * With editMode "click" a cell shows its value as a button that opens the control; Enter, Escape or leaving the
 * control closes it. Checkboxes and the cells of an "added" row are always open.
 * A column with "source" { label, value, options: [{ label, value }] } has a choice in its heading that fires
 * "sourcechange" { key, value }. A mark's "issues" { field: { message, asTyped, actions: [{ name, label }] } } stand under
 * the cell, their actions firing "rowaction" { key, name, field }; with "asTyped" the cell is a text input, so that a
 * value its own control could not hold stays in view. focusRow(key) brings a row into view and gives it the focus.
 *
 * A column with "tones" { value: tone } fills the cells that hold one of those values, editable or not.
 *
 * A column with "picker" has no control of its own: its editable cell is a button that fires "celledit" { key, field,
 * row }, and the owner edits the value elsewhere. focusCell(key, field) gives the focus back to it.
 *
 * A row is identified by its keyField, else its Id, else its position.
 * Selecting one row or all rows changes only the rows in "rows". A selection of a row that is not there
 * (filtered out) is kept but not counted: "selectedKeys" lists what is shown, "keptKeys" everything.
 * A caller that passes "selected-keys" back must pass "keptKeys", or the hidden ones are forgotten.
 */
export default class KilimDataList extends LightningElement {
    labels = {
        selectAll: labelSelectAll,
        rowActions: labelRowActions,
        sortBy: labelSortBy,
        sortDirection: labelSortDirection,
        newRecord: labelNewRecord
    };

    /**
     * [{ key, label, type: text|number|date|datetime|checkbox|picklist|badge, variants: { value: badgeVariant }, bar, fill,
     * options: [{ label, value }], summary, editable, multiline, picker, tones: { value: tone } }]; "bar" draws a number against the largest one,
     * "summary" adds a footer: the sum of numbers, or the share of each badge value; "multiline" edits text in a text area
     */
    @api columns = [];
    /** The field of a row that identifies it. */
    @api keyField = 'id';
    /** The name of the table for screen readers. */
    @api label = labelRecords;
    @api selectable = false;
    @api clickable = false;
    @api emptyTitle = labelNoRecords;
    @api emptyText;
    /** A tone name; draws a stripe down the left side. */
    @api tone;
    /** { [rowKey]: { state: 'changed'|'added'|'deleted', extra: [column], was: { field: value }, message, actions: [{ name, label }] } } */
    @api marks = {};
    /** 'always': every editable cell has its control. 'click': the control opens on the cell's button. */
    @api editMode = 'always';
    /** `key:field` of the open cell in click mode. */
    editing;
    pendingFocus;

    _rows = [];
    _selected = [];
    sortKey;
    sortDirection = 'asc';

    @api
    get rows() {
        return this._rows;
    }
    set rows(value) {
        // A position means another record once the rows change.
        const positions = new Set(this._rows.flatMap((row, index) => (this.hasId(row) ? [] : [String(index)])));
        this._selected = this._selected.filter((key) => !positions.has(key));
        this._rows = value || [];
    }

    @api
    get selectedKeys() {
        return this.selectedRows.map((item) => item.key);
    }
    set selectedKeys(value) {
        this._selected = (value || []).map(String);
    }

    hasId(row) {
        return !isBlank(row[this.keyField]) || !isBlank(row.Id);
    }
    keyOf(row, index) {
        if (!isBlank(row[this.keyField])) {
            return row[this.keyField];
        }
        return isBlank(row.Id) ? index : row.Id;
    }
    /** The control of a cell, if it has one. */
    controlOf(column, value, isButton) {
        if (isButton || column.type === 'badge') {
            return {};
        }
        if (column.picker) {
            return column.editable ? { isSearch: true } : {};
        }
        if (!column.editable) {
            // A read-only checkbox still looks like one.
            return column.type === 'checkbox' ? { isCheckbox: true, checked: value === true, readOnly: true } : {};
        }
        const editor = EDITORS[column.type] || 'text';
        const inputValue = isBlank(value) ? '' : String(value);
        if (editor === 'checkbox') {
            return { isCheckbox: true, checked: value === true, inputValue };
        }
        if (editor === 'picklist') {
            const options = (column.options || []).map((option) => ({ value: String(option.value), label: option.label }));
            // A value that is no longer offered is still the value of the record.
            if (inputValue !== '' && !options.some((option) => option.value === inputValue)) {
                options.unshift({ value: inputValue, label: inputValue });
            }
            options.unshift({ value: '', label: '—' });
            return {
                isSelect: true,
                inputValue,
                options: options.map((option) => ({ ...option, selected: option.value === inputValue }))
            };
        }
        if (editor === 'text' && column.multiline) {
            return { isTextArea: true, inputValue };
        }
        // Wide enough to read the value while editing it; the frame scrolls when the columns do not all fit.
        const fit = editor === 'text' ? `--kilim-field: ${Math.min(Math.max(inputValue.length + 3, 8), 32)}ch;` : null;
        return { isInput: true, inputType: editor, step: editor === 'number' ? 'any' : null, inputValue, fit };
    }
    get keyedRows() {
        return this._rows.map((row, index) => ({ row, key: this.keyOf(row, index) }));
    }
    get selectedRows() {
        return this.keyedRows.filter((item) => this._selected.includes(String(item.key)));
    }
    get isEmpty() {
        return this._rows.length === 0;
    }
    get allSelected() {
        return !this.isEmpty && this.selectedRows.length === this._rows.length;
    }
    get frameClass() {
        return this.tone ? `kilim-frame kilim-striped kilim-tone-${toneOf(this.tone)}` : 'kilim-frame';
    }
    textOf(column, value) {
        const option = column.options?.find((item) => String(item.value) === String(value));
        return option ? option.label : format(value, column.type);
    }
    /** The old value of a cell, in words: a checkbox has no text of its own. */
    savedText(column, value) {
        if (column.type === 'checkbox' && typeof value === 'boolean') {
            return value ? labelChecked : labelUnchecked;
        }
        return this.textOf(column, value) || '—';
    }
    get footer() {
        const columns = this.columns || [];
        if (!columns.some((column) => column.summary)) {
            return undefined;
        }
        return columns.map((column) => {
            const cell = { key: column.key, cellClass: column.type === 'number' ? 'kilim-number' : '' };
            if (column.summary && column.type === 'number') {
                cell.total = formatNumber(this._rows.reduce((sum, row) => sum + (Number(row[column.key]) || 0), 0));
            } else if (column.summary && column.type === 'badge') {
                const counts = new Map();
                this._rows.forEach((row) => {
                    const value = row[column.key];
                    if (!isBlank(value)) {
                        counts.set(value, (counts.get(value) || 0) + 1);
                    }
                });
                cell.share = [...counts].map(([value, count]) => ({
                    key: String(value),
                    partClass: `kilim-part kilim-tone-${toneOf(column.variants?.[value])}`,
                    style: `flex-grow: ${count}`
                }));
                cell.shareText = [...counts].map(([value, count]) => `${this.textOf(column, value)} ${count}`).join(', ');
            }
            return cell;
        });
    }
    get hasActions() {
        return Object.values(this.marks || {}).some((mark) => mark.actions?.length);
    }
    get tableClass() {
        return this.clickable ? 'kilim-clickable' : '';
    }
    get headers() {
        return (this.columns || []).map((column) => {
            const sorted = column.key === this.sortKey;
            const ascending = this.sortDirection === 'asc';
            return {
                key: column.key,
                label: column.label,
                source: column.source && {
                    ...column.source,
                    options: column.source.options.map((option) => ({ ...option, selected: option.value === column.source.value }))
                },
                hasSource: column.source ? 'true' : null,
                headerClass: column.type === 'number' ? 'kilim-number' : '',
                ariaSort: sorted ? (ascending ? 'ascending' : 'descending') : 'none',
                mark: sorted ? (ascending ? '▲' : '▼') : ''
            };
        });
    }
    /** The sort choice of the card layout, which hides the headings. */
    get sorter() {
        if (this._rows.length < 2) {
            return undefined;
        }
        const value = this.sortKey === undefined ? '' : String(this.sortKey);
        const options = [{ key: '', label: '—' }, ...(this.columns || [])].map((column) => ({
            value: String(column.key),
            label: column.label,
            selected: String(column.key) === value
        }));
        return { value, options, unsorted: value === '', mark: this.sortDirection === 'asc' ? '▲' : '▼' };
    }
    handleSorter(event) {
        event.stopPropagation();
        const { value } = event.target;
        this.sortKey = this.columns.find((column) => String(column.key) === value)?.key;
        this.sortDirection = 'asc';
    }
    handleDirection() {
        this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    }

    /** What a card says beside its title about what is not saved. */
    chipOf(mark) {
        const toFix = Object.keys(mark.issues || {}).length;
        if (toFix) {
            return { label: labelToFix.replace('{0}', () => toFix), className: 'kilim-chip kilim-tone-madder' };
        }
        if (mark.message) {
            return { label: labelRecordNotSaved, className: 'kilim-chip kilim-tone-madder' };
        }
        if (mark.state === 'added') {
            return { label: labelNew, className: 'kilim-chip kilim-tone-green' };
        }
        return mark.state === 'changed' ? { label: labelChanged, className: 'kilim-chip kilim-tone-saffron' } : undefined;
    }

    /** New rows stay on top, in the order they came. */
    get sortedRows() {
        const isAdded = (item) => this.marks?.[item.key]?.state === 'added';
        const rows = this.keyedRows;
        return [...rows.filter(isAdded), ...this.sortByColumn(rows.filter((item) => !isAdded(item)))];
    }
    sortByColumn(rows) {
        const column = (this.columns || []).find((item) => item.key === this.sortKey);
        if (!column) {
            return rows;
        }
        const compare = COMPARE[column.type] || COMPARE.text;
        const sign = this.sortDirection === 'asc' ? 1 : -1;
        const isMissing = (value) => isBlank(value) || (column.type === 'date' && Number.isNaN(toTime(value)));
        return rows.sort((first, second) => {
            const a = first.row[column.key];
            const b = second.row[column.key];
            // Blanks stay at the bottom in both directions.
            if (isMissing(a) || isMissing(b)) {
                return isMissing(a) - isMissing(b);
            }
            return sign * compare(a, b);
        });
    }
    get viewRows() {
        const columns = this.columns || [];
        const largest = new Map(
            columns
                .filter((column) => column.bar && column.type === 'number')
                .map((column) => [column.key, Math.max(0, ...this._rows.map((row) => Number(row[column.key]) || 0))])
        );
        const barOf = (column, value) =>
            largest.get(column.key) > 0 && Number(value) > 0 ? `width: ${(Number(value) / largest.get(column.key)) * 100}%` : null;
        return this.sortedRows.map(({ row, key: id }) => {
            const key = String(id);
            const selected = this._selected.includes(key);
            const texts = columns.map((column) => this.textOf(column, row[column.key]));
            // A blank first cell names the row by the first cell that says something.
            const name = texts.find((text) => text !== '') || key;
            const mark = this.marks?.[key] || {};
            const deleted = mark.state === 'deleted';
            const added = mark.state === 'added';
            const issueOf = (column) => {
                const issue = mark.issues?.[column.key];
                return issue && {
                    message: issue.message,
                    asTyped: issue.asTyped,
                    actions: (issue.actions || []).map((action) => ({ ...action, pickName: `${action.label}, ${name}` }))
                };
            };
            // A value that could not be read is edited as text, which holds anything.
            const editedAs = (column) => (issueOf(column)?.asTyped ? { ...column, type: 'text', multiline: false } : column);
            const extras = (added ? mark.extra || [] : []).map((column) => {
                const control = this.controlOf({ ...editedAs(column), editable: true }, row[column.key], false);
                return {
                    ...control,
                    issue: issueOf(column),
                    key: column.key,
                    label: column.label,
                    required: column.required ? 'true' : null,
                    pickName: `${column.label}, ${name}`,
                    searchText: control.isSearch ? this.textOf(column, row[column.key]) || '—' : undefined,
                    searchName: control.isSearch ? this.editName(column, name, this.textOf(column, row[column.key])) : null
                };
            });
            const chip = this.chipOf(mark);
            // The first cell titles the card; a new record has a line of its own for that, as its first cell is a field.
            return {
                key,
                selected,
                chip,
                added,
                selectName: labelSelectRow.replace('{0}', () => name),
                rowClass: [
                    selected && 'kilim-selected',
                    mark.state && `kilim-${mark.state}`,
                    (extras.length || mark.message) && 'kilim-joined'
                ]
                    .filter(Boolean)
                    .join(' '),
                actions: (mark.actions || []).map((action) => ({ ...action, pickName: `${action.label}, ${name}` })),
                message: mark.message,
                messageKey: `${key}-message`,
                extras: extras.length ? extras : null,
                extraKey: `${key}-extra`,
                cells: columns.map((column, index) => {
                    const text = texts[index];
                    const isBadge = column.type === 'badge' && text !== '';
                    // The first cell is a native button, so the keyboard can open a row.
                    const isButton = this.clickable && index === 0;
                    const isFill = isBadge && !isButton && Boolean(column.fill);
                    const value = row[column.key];
                    // A row marked for deletion is only read.
                    const editable = added ? Boolean(column.createable) : !deleted && column.editable;
                    const control = this.controlOf({ ...editedAs(column), editable }, value, isButton);
                    const issue = issueOf(column);
                    const hasWas = !deleted && Boolean(mark.was) && Object.hasOwn(mark.was, column.key);
                    const wasText = hasWas ? this.savedText(column, mark.was[column.key]) : undefined;
                    const tone = !isBlank(value) && column.tones && Object.hasOwn(column.tones, value) && column.tones[value];
                    let hasControl = Boolean(control.isInput || control.isTextArea || control.isCheckbox || control.isSelect);
                    const closed =
                        this.editMode === 'click' && hasControl && !added && !control.isCheckbox &&
                        this.editing !== `${key}:${column.key}`;
                    if (closed) {
                        control.isInput = control.isTextArea = control.isSelect = false;
                        control.isClosed = true;
                        hasControl = false;
                    }
                    return {
                        ...control,
                        issue,
                        isPlain: !hasControl && !closed && !control.isSearch && !isBadge && !isButton,
                        searchText: control.isSearch ? text || '—' : undefined,
                        searchName: control.isSearch ? this.editName(column, name, text) : null,
                        closedText: closed ? text || '—' : undefined,
                        editName: closed ? this.editName(column, name, text) : null,
                        key: column.key,
                        label: column.label,
                        text: isButton && text === '' ? '—' : text,
                        openName: isButton && text === '' ? labelOpenRow.replace('{0}', () => name) : null,
                        isButton,
                        isBadge: isBadge && !isButton && !isFill && !closed,
                        isFill: isFill && (deleted || !column.options),
                        isPicker: !deleted && isFill && Boolean(column.options),
                        required: added && column.required ? 'true' : null,
                        hasWas,
                        wasText,
                        wasName: hasWas
                            ? labelUndoCell.replace('{0}', () => `${column.label}, ${name}`).replace('{1}', () => wasText)
                            : null,
                        value,
                        fillClass: `kilim-status kilim-tone-${toneOf(column.variants?.[value])}`,
                        options: control.options || (column.options || []).map((option) => ({ ...option, selected: String(option.value) === String(value) })),
                        pickName: `${column.label}, ${name}`,
                        isBadgeButton: isBadge && isButton,
                        isTextButton: isButton && !isBadge,
                        variant: column.variants?.[row[column.key]],
                        barStyle: hasControl ? null : barOf(column, row[column.key]),
                        titleChip: index === 0 && !added ? chip : undefined,
                        cellClass: [
                            index === 0 && !added && 'kilim-title',
                            column.type === 'number' ? 'kilim-number' : isFill ? 'kilim-fill' : '',
                            hasWas && 'kilim-dirty',
                            tone && `kilim-toned kilim-tone-${toneOf(tone)}`,
                            issue && 'kilim-issue-cell'
                        ]
                            .filter(Boolean)
                            .join(' ')
                    };
                })
            };
        });
    }

    renderedCallback() {
        const all = this.template.querySelector('input.kilim-all');
        if (all) {
            all.indeterminate = !this.allSelected && this.selectedRows.length > 0;
        }
        // A rendered option does not move the choice back by itself, and a text area has no value attribute.
        this.template.querySelectorAll('select, textarea').forEach((control) => {
            control.value = control.dataset.value;
        });
        if (this.pendingFocus) {
            const { cell, row, selectors } = this.pendingFocus;
            this.pendingFocus = undefined;
            const wanted = (node) => (row ? node.dataset.key === row : `${node.dataset.key}:${node.dataset.field}` === cell);
            // The first kind of control that is there takes the focus.
            selectors
                .map((selector) => [...this.template.querySelectorAll(selector)].find(wanted))
                .find(Boolean)
                ?.focus();
        }
    }

    handleSort(event) {
        const { key } = event.currentTarget.dataset;
        const same = key === String(this.sortKey);
        this.sortDirection = same && this.sortDirection === 'asc' ? 'desc' : 'asc';
        this.sortKey = this.columns.find((column) => String(column.key) === key).key;
    }
    handleRowClick(event) {
        if (!this.clickable) {
            return;
        }
        const { key } = event.currentTarget.dataset;
        const item = this.keyedRows.find((keyed) => String(keyed.key) === key);
        this.dispatchEvent(new CustomEvent('rowclick', { detail: { key: item.key, row: { ...item.row } } }));
    }
    handleSelect(event) {
        const { key } = event.target.dataset;
        const others = this._selected.filter((item) => item !== key);
        this._selected = event.target.checked ? [...others, key] : others;
        this.emitSelection();
    }
    handleSelectAll(event) {
        const shown = this.keyedRows.map((item) => String(item.key));
        const hidden = this._selected.filter((key) => !shown.includes(key));
        this._selected = event.target.checked ? [...hidden, ...shown] : hidden;
        this.emitSelection();
    }
    handlePick(event) {
        event.stopPropagation();
        const select = event.target;
        const { key, field, value: before } = select.dataset;
        const item = this.keyedRows.find((keyed) => String(keyed.key) === key);
        const column = this.columns.find((candidate) => String(candidate.key) === field);
        const option = column.options.find((candidate) => String(candidate.value) === select.value);
        const change = new CustomEvent('cellchange', {
            cancelable: true,
            detail: { key: item.key, field: column.key, value: option.value, row: { ...item.row } }
        });
        if (!this.dispatchEvent(change)) {
            select.value = before;
        }
    }

    /** A column of the table, or one a new row asks for under it. */
    columnOf(rowKey, field) {
        const extra = this.marks?.[rowKey]?.extra || [];
        return [...this.columns, ...extra].find((candidate) => String(candidate.key) === field);
    }

    editName(column, rowName, text) {
        return labelEditCell.replace('{0}', () => `${column.label}, ${rowName}`).replace('{1}', () => text || '—');
    }

    @api
    focusCell(key, field) {
        [...this.template.querySelectorAll('button.kilim-cell')]
            .find((node) => node.dataset.key === String(key) && node.dataset.field === field)
            ?.focus();
    }

    @api
    focusRow(key) {
        const row = [...this.template.querySelectorAll('tbody tr[data-key]')].find((node) => node.dataset.key === String(key));
        row?.scrollIntoView?.({ block: 'center' });
        row?.querySelector('input, select, textarea, button')?.focus();
    }

    handleSource(event) {
        event.stopPropagation();
        const { key } = event.target.dataset;
        const column = this.columns.find((candidate) => String(candidate.key) === key);
        this.dispatchEvent(new CustomEvent('sourcechange', { detail: { key: column.key, value: event.target.value } }));
    }

    handleSearch(event) {
        event.stopPropagation();
        const { key, field } = event.currentTarget.dataset;
        const item = this.keyedRows.find((keyed) => String(keyed.key) === key);
        this.dispatchEvent(new CustomEvent('celledit', { detail: { key: item.key, field, row: { ...item.row } } }));
    }

    handleOpen(event) {
        event.stopPropagation();
        const { key, field } = event.currentTarget.dataset;
        this.editing = `${key}:${field}`;
        this.pendingFocus = { cell: this.editing, selectors: ['.kilim-input'] };
    }
    handleBlur(event) {
        const { key, field } = event.target.dataset;
        if (this.editing === `${key}:${field}`) {
            this.editing = undefined;
        }
    }
    /** Enter keeps what was typed (the control's change has fired or fires with it); Escape gives it up. */
    handleKey(event) {
        const control = event.target;
        const { key, field, value } = control.dataset;
        const escape = event.key === 'Escape';
        const enter = event.key === 'Enter' && control.tagName !== 'TEXTAREA';
        if ((!escape && !enter) || this.editing !== `${key}:${field}`) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (escape) {
            control.value = value;
        }
        this.pendingFocus = { cell: this.editing, selectors: ['button.kilim-cell'] };
        this.editing = undefined;
    }

    handleEdit(event) {
        event.stopPropagation();
        const control = event.target;
        const { key, field, value: before } = control.dataset;
        // An unreadable number reads as empty; it must not clear the record's value.
        if (control.validity?.badInput) {
            return;
        }
        const item = this.keyedRows.find((keyed) => String(keyed.key) === key);
        const column = this.columnOf(key, field);
        const change = new CustomEvent('cellchange', {
            cancelable: true,
            detail: { key: item.key, field: column.key, value: valueOf(control, column.type), row: { ...item.row } }
        });
        if (!this.dispatchEvent(change)) {
            if (control.type === 'checkbox') {
                control.checked = item.row[column.key] === true;
            } else {
                control.value = before;
            }
        }
    }

    get columnCount() {
        return (this.columns || []).length + (this.selectable ? 1 : 0) + (this.hasActions ? 1 : 0);
    }
    handleAction(event) {
        event.stopPropagation();
        const { key, name, field } = event.currentTarget.dataset;
        const item = this.keyedRows.find((keyed) => String(keyed.key) === key);
        const detail = field ? { key: item.key, name, field } : { key: item.key, name };
        // The pressed button goes away; keep the keyboard where it was.
        const inCell = ['button.kilim-cell', 'input.kilim-check'];
        this.pendingFocus = field
            ? { cell: `${key}:${field}`, selectors: [...inCell, 'input.kilim-input', 'select.kilim-input'] }
            : { row: key, selectors: ['button.kilim-action', ...inCell] };
        const pending = this.pendingFocus;
        this.dispatchEvent(new CustomEvent('rowaction', { detail }));
        // An owner that changes nothing renders nothing; the focus must not jump on a later render.
        Promise.resolve().then(() => {
            if (this.pendingFocus === pending) {
                this.pendingFocus = undefined;
            }
        });
    }

    stopOnPicker(event) {
        if (event.currentTarget.querySelector('select, input, textarea, button.kilim-was, button.kilim-cell, button.kilim-fix')) {
            event.stopPropagation();
        }
    }
    // Choosing a row is not opening it.
    stop(event) {
        event.stopPropagation();
    }
    emitSelection() {
        this.dispatchEvent(new CustomEvent('selectionchange', { detail: { selectedKeys: this.selectedKeys, keptKeys: [...this._selected] } }));
    }
}
