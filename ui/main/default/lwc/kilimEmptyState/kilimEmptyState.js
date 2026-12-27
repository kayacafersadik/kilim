import { LightningElement, api } from 'lwc';

/** Says that there is nothing here, and what can be done. Fires "action". */
export default class KilimEmptyState extends LightningElement {
    @api title;
    @api text;
    @api actionLabel;

    handleAction() {
        this.dispatchEvent(new CustomEvent('action'));
    }
}
