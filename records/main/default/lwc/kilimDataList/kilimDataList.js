import { LightningElement, api } from 'lwc';
import LOCALE from '@salesforce/i18n/locale';
import { formatDate, formatNumber, toTime } from 'c/kilimFormat';
import labelRecords from '@salesforce/label/c.Kilim_Records';
import labelNoRecords from '@salesforce/label/c.Kilim_NoRecords';
import labelSelectAll from '@salesforce/label/c.Kilim_SelectAll';
import labelSelectRow from '@salesforce/label/c.Kilim_SelectRow';
import labelOpenRow from '@salesforce/label/c.Kilim_OpenRow';

const isBlank = (value) => value === undefined || value === null || value === '';

const COMPARE = {
    number: (a, b) => Number(a) - Number(b),
    date: (a, b) => toTime(a) - toTime(b),
    text: (a, b) => String(a).localeCompare(String(b), LOCALE, { numeric: true })
};
COMPARE.badge = COMPARE.text;

function format(value, type) {
    if (isBlank(value)) {
        return '';
    }
    if (type === 'number') {
        return formatNumber(value);
    }
    return type === 'date' ? formatDate(value) : String(value);
}

/**
 * A dense, sortable table. On a narrow screen each row becomes a block.
 * Fires "rowclick" { key, row } when "clickable", and "selectionchange" { selectedKeys, keptKeys } when "selectable".
 *
 * A row is identified by its keyField, else its Id, else its position.
 * Selecting one row or all rows changes only the rows in "rows". A selection of a row that is not there
 * (filtered out) is kept but not counted: "selectedKeys" lists what is shown, "keptKeys" everything.
 * A caller that passes "selected-keys" back must pass "keptKeys", or the hidden ones are forgotten.
 */
export default class KilimDataList extends LightningElement {
    labels = { selectAll: labelSelectAll };

    /** [{ key, label, type: text|number|date|badge, variants: { value: badgeVariant }, bar }]; "bar" draws a number against the largest one */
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
                headerClass: column.type === 'number' ? 'kilim-number' : '',
                ariaSort: sorted ? (ascending ? 'ascending' : 'descending') : 'none',
                mark: sorted ? (ascending ? '▲' : '▼') : ''
            };
        });
    }
    get sortedRows() {
        const column = (this.columns || []).find((item) => item.key === this.sortKey);
        if (!column) {
            return this.keyedRows;
        }
        const compare = COMPARE[column.type] || COMPARE.text;
        const sign = this.sortDirection === 'asc' ? 1 : -1;
        const isMissing = (value) => isBlank(value) || (column.type === 'date' && Number.isNaN(toTime(value)));
        return this.keyedRows.sort((first, second) => {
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
            const texts = columns.map((column) => format(row[column.key], column.type));
            // A blank first cell names the row by the first cell that says something.
            const name = texts.find((text) => text !== '') || key;
            return {
                key,
                selected,
                selectName: labelSelectRow.replace('{0}', () => name),
                rowClass: selected ? 'kilim-selected' : '',
                cells: columns.map((column, index) => {
                    const text = texts[index];
                    const isBadge = column.type === 'badge' && text !== '';
                    // The first cell is a native button, so the keyboard can open a row.
                    const isButton = this.clickable && index === 0;
                    return {
                        key: column.key,
                        label: column.label,
                        text: isButton && text === '' ? '—' : text,
                        openName: isButton && text === '' ? labelOpenRow.replace('{0}', () => name) : null,
                        isButton,
                        isBadge: isBadge && !isButton,
                        isBadgeButton: isBadge && isButton,
                        isTextButton: isButton && !isBadge,
                        variant: column.variants?.[row[column.key]],
                        barStyle: barOf(column, row[column.key]),
                        cellClass: column.type === 'number' ? 'kilim-number' : ''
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
    // Choosing a row is not opening it.
    stop(event) {
        event.stopPropagation();
    }
    emitSelection() {
        this.dispatchEvent(new CustomEvent('selectionchange', { detail: { selectedKeys: this.selectedKeys, keptKeys: [...this._selected] } }));
    }
}
