import { LightningElement, api } from 'lwc';
import LOCALE from '@salesforce/i18n/locale';
import TIME_ZONE from '@salesforce/i18n/timeZone';
import labelRecords from '@salesforce/label/c.Kilim_Records';
import labelNoRecords from '@salesforce/label/c.Kilim_NoRecords';
import labelSelectAll from '@salesforce/label/c.Kilim_SelectAll';
import labelSelectRow from '@salesforce/label/c.Kilim_SelectRow';

const isBlank = (value) => value === undefined || value === null || value === '';

const COMPARE = {
    number: (a, b) => Number(a) - Number(b),
    date: (a, b) => Date.parse(a) - Date.parse(b),
    text: (a, b) => String(a).localeCompare(String(b), LOCALE, { numeric: true })
};
COMPARE.badge = COMPARE.text;

function format(value, type) {
    if (isBlank(value)) {
        return '';
    }
    if (type === 'number' && Number.isFinite(Number(value))) {
        return new Intl.NumberFormat(LOCALE).format(Number(value));
    }
    if (type === 'date' && !Number.isNaN(Date.parse(value))) {
        // A date without a time is a calendar day: a time zone must not move it.
        const timeZone = /^\d{4}-\d{2}-\d{2}$/.test(value) ? 'UTC' : TIME_ZONE;
        return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeZone }).format(new Date(value));
    }
    return String(value);
}

/**
 * A dense, sortable table. On a narrow screen each row becomes a block.
 * Fires "rowclick" { key, row } when "clickable", and "selectionchange" { selectedKeys } when "selectable".
 */
export default class KilimDataList extends LightningElement {
    labels = { selectAll: labelSelectAll };

    /** [{ key, label, type: text|number|date|badge, variants: { value: badgeVariant } }] */
    @api columns = [];
    /** The field of a row that identifies it. */
    @api keyField = 'id';
    /** The name of the table for screen readers. */
    @api label = labelRecords;
    @api selectable = false;
    @api clickable = false;
    @api emptyTitle = labelNoRecords;
    @api emptyText;

    _rows = [];
    _selected = [];
    sortKey;
    sortDirection = 'asc';

    @api
    get rows() {
        return this._rows;
    }
    set rows(value) {
        this._rows = value || [];
    }

    @api
    get selectedKeys() {
        return this.selectedRows.map((row) => row[this.keyField]);
    }
    set selectedKeys(value) {
        this._selected = (value || []).map(String);
    }

    get selectedRows() {
        return this._rows.filter((row) => this._selected.includes(String(row[this.keyField])));
    }
    get isEmpty() {
        return this._rows.length === 0;
    }
    get allSelected() {
        return !this.isEmpty && this.selectedRows.length === this._rows.length;
    }
    get tableClass() {
        return this.clickable ? 'clickable' : '';
    }
    get headers() {
        return (this.columns || []).map((column) => {
            const sorted = column.key === this.sortKey;
            const ascending = this.sortDirection === 'asc';
            return {
                key: column.key,
                label: column.label,
                headerClass: column.type === 'number' ? 'number' : '',
                ariaSort: sorted ? (ascending ? 'ascending' : 'descending') : 'none',
                mark: sorted ? (ascending ? '▲' : '▼') : ''
            };
        });
    }
    get sortedRows() {
        const column = (this.columns || []).find((item) => item.key === this.sortKey);
        if (!column) {
            return this._rows;
        }
        const compare = COMPARE[column.type] || COMPARE.text;
        const sign = this.sortDirection === 'asc' ? 1 : -1;
        return [...this._rows].sort((first, second) => {
            const a = first[column.key];
            const b = second[column.key];
            // Blanks stay at the bottom in both directions.
            if (isBlank(a) || isBlank(b)) {
                return isBlank(a) - isBlank(b);
            }
            return sign * compare(a, b);
        });
    }
    get viewRows() {
        const columns = this.columns || [];
        return this.sortedRows.map((row) => {
            const key = String(row[this.keyField]);
            const selected = this._selected.includes(key);
            const name = columns.length ? format(row[columns[0].key], columns[0].type) : key;
            return {
                key,
                selected,
                selectName: labelSelectRow.replace('{0}', () => name || key),
                rowClass: selected ? 'selected' : '',
                cells: columns.map((column, index) => {
                    const text = format(row[column.key], column.type);
                    const isBadge = column.type === 'badge' && text !== '';
                    return {
                        key: column.key,
                        label: column.label,
                        text,
                        isBadge,
                        // The first cell is a native button, so the keyboard can open a row.
                        isButton: this.clickable && index === 0 && !isBadge,
                        variant: column.variants?.[row[column.key]],
                        cellClass: column.type === 'number' ? 'number' : ''
                    };
                })
            };
        });
    }

    renderedCallback() {
        const all = this.template.querySelector('input.all');
        if (all) {
            all.indeterminate = !this.allSelected && this.selectedRows.length > 0;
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
        const row = this._rows.find((item) => String(item[this.keyField]) === key);
        this.dispatchEvent(new CustomEvent('rowclick', { detail: { key: row[this.keyField], row: { ...row } } }));
    }
    handleSelect(event) {
        const { key } = event.target.dataset;
        const others = this._selected.filter((item) => item !== key);
        this._selected = event.target.checked ? [...others, key] : others;
        this.emitSelection();
    }
    handleSelectAll(event) {
        this._selected = event.target.checked ? this._rows.map((row) => String(row[this.keyField])) : [];
        this.emitSelection();
    }
    // Choosing a row is not opening it.
    stop(event) {
        event.stopPropagation();
    }
    emitSelection() {
        this.dispatchEvent(new CustomEvent('selectionchange', { detail: { selectedKeys: this.selectedKeys } }));
    }
}
