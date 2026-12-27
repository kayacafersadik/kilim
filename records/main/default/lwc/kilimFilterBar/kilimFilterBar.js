import { LightningElement, api } from 'lwc';
import labelSearch from '@salesforce/label/c.Kilim_FilterSearch';
import labelAll from '@salesforce/label/c.Kilim_All';
import labelClearAll from '@salesforce/label/c.Kilim_ClearAll';
import labelFilters from '@salesforce/label/c.Kilim_Filters';
import labelActiveFilters from '@salesforce/label/c.Kilim_ActiveFilters';
import labelRemoveFilter from '@salesforce/label/c.Kilim_RemoveFilter';

/**
 * Search text and select filters, with a chip per chosen filter.
 * Fires "change" with { search, filters: { name: value } }; an unused filter is ''.
 */
export default class KilimFilterBar extends LightningElement {
    labels = { search: labelSearch, clearAll: labelClearAll, filters: labelFilters, active: labelActiveFilters };

    /** [{ name, label, options: [{ label, value }] }] */
    @api filters = [];

    _search = '';
    _values = {};

    @api
    get search() {
        return this._search;
    }
    set search(value) {
        this._search = value || '';
    }

    /** { name: value } */
    @api
    get values() {
        return this._values;
    }
    set values(value) {
        this._values = { ...value };
    }

    get selects() {
        return (this.filters || []).map((filter) => {
            const current = this.chosen(filter);
            return {
                name: filter.name,
                label: filter.label,
                options: [{ label: labelAll, value: '' }, ...(filter.options || [])].map((option) => ({
                    ...option,
                    selected: String(option.value) === String(current)
                }))
            };
        });
    }
    get chips() {
        return this.selects.flatMap((filter) => {
            const chosen = filter.options.find((option) => option.selected && option.value !== '');
            if (!chosen) {
                return [];
            }
            const text = `${filter.label}: ${chosen.label}`;
            return [{ name: filter.name, text, removeName: labelRemoveFilter.replace('{0}', () => text) }];
        });
    }
    get isActive() {
        return this._search !== '' || this.chips.length > 0;
    }

    // The chosen value, or '' when it is not among the options.
    chosen(filter) {
        const current = String(this._values[filter.name] ?? '');
        return (filter.options || []).some((option) => String(option.value) === current) ? this._values[filter.name] : '';
    }

    handleSearch(event) {
        // A native input event leaves the shadow root; the caller only needs "change".
        event.stopPropagation();
        this._search = event.target.value;
        this.emit();
    }
    handleSelect(event) {
        event.stopPropagation();
        this._values = { ...this._values, [event.target.dataset.name]: event.target.value };
        this.emit();
    }
    handleRemove(event) {
        this._values = { ...this._values, [event.currentTarget.dataset.name]: '' };
        this.keepFocus();
        this.emit();
    }
    handleClear() {
        this._search = '';
        this._values = {};
        this.keepFocus();
        this.emit();
    }
    stopInput(event) {
        event.stopPropagation();
    }

    // The used button disappears, so focus would fall back to the page.
    keepFocus() {
        this.template.querySelector('input').focus();
    }
    emit() {
        const filters = {};
        (this.filters || []).forEach((filter) => {
            filters[filter.name] = this.chosen(filter);
        });
        this.dispatchEvent(new CustomEvent('change', { detail: { search: this._search, filters } }));
    }
}
