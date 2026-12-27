import { LightningElement, api } from 'lwc';
import { toneOf, statusOf } from 'c/kilimFormat';
import labelDismiss from '@salesforce/label/c.Kilim_Dismiss';

/** A message across the page. Fires "action" and "dismiss"; you remove it. */
export default class KilimAlert extends LightningElement {
    @api title;
    @api text;
    /** info (default), success, warning or error */
    @api variant = 'info';
    @api actionLabel;
    @api dismissible = false;

    labels = { dismiss: labelDismiss };

    get kind() {
        return statusOf(this.variant) ? this.variant : 'info';
    }
    get status() {
        return statusOf(this.kind);
    }
    get alertClass() {
        return `kilim-alert kilim-tone-${toneOf(this.kind)}`;
    }
    get role() {
        return this.kind === 'error' ? 'alert' : 'status';
    }

    handleAction() {
        this.dispatchEvent(new CustomEvent('action'));
    }
    handleDismiss() {
        this.dispatchEvent(new CustomEvent('dismiss'));
    }
}
