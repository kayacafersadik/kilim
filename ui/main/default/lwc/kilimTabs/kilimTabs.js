import { LightningElement, api } from 'lwc';

/**
 * One choice of a few views, as pressed buttons. Fires "select" { value }.
 * The caller shows the content of the chosen view.
 */
export default class KilimTabs extends LightningElement {
    /** [{ value, label, count }] */
    @api tabs = [];
    /** the name of the group for screen readers */
    @api label;

    chosen;

    @api
    get value() {
        return this.chosen ?? this.tabs?.[0]?.value;
    }
    set value(value) {
        this.chosen = value;
    }

    get buttons() {
        return (this.tabs || []).map((tab) => ({
            ...tab,
            hasCount: tab.count !== undefined && tab.count !== null,
            pressed: tab.value === this.value ? 'true' : 'false'
        }));
    }

    handleClick(event) {
        const tab = this.tabs[Number(event.currentTarget.dataset.index)];
        if (tab.value === this.value) {
            return;
        }
        this.chosen = tab.value;
        this.dispatchEvent(new CustomEvent('select', { detail: { value: tab.value } }));
    }
}
