import { LightningElement, api } from 'lwc';
import { initialsOf, toneOf } from 'c/kilimFormat';
import labelNothingWaiting from '@salesforce/label/c.Kilim_NothingWaiting';

/** What is waiting for the user, one action each. Fires "action" { id }. */
export default class KilimQueue extends LightningElement {
    /** [{ id, title, subtitle, tone, actionLabel, primary }] */
    @api items = [];
    @api emptyText = labelNothingWaiting;

    get rows() {
        return (this.items || []).map((item) => ({
            ...item,
            mark: initialsOf(item.title).slice(0, 1),
            markClass: `kilim-symbol kilim-tone-${toneOf(item.tone)}`,
            buttonClass: item.primary ? 'kilim-action kilim-primary' : 'kilim-action',
            // Several buttons read "Open": say which item each one is for.
            actionName: `${item.actionLabel}: ${item.title}`
        }));
    }
    get isEmpty() {
        return this.rows.length === 0;
    }

    handleAction(event) {
        const item = this.items[Number(event.currentTarget.dataset.index)];
        this.dispatchEvent(new CustomEvent('action', { detail: { id: item.id } }));
    }
}
