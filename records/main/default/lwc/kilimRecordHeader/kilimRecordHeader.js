import { LightningElement, api } from 'lwc';
import labelActions from '@salesforce/label/c.Kilim_Actions';

/** The top of a record page: name, status, key fields and actions. Fires "action" { name }. */
export default class KilimRecordHeader extends LightningElement {
    labels = { actions: labelActions };

    @api title;
    @api subtitle;
    @api badgeLabel;
    /** neutral (default), info, success, warning or error */
    @api badgeVariant;
    /** [{ label, value, href }] */
    @api fields = [];
    /** [{ name, label, variant, disabled }]; variant is a lightning-button variant */
    @api actions = [];

    get viewFields() {
        return (this.fields || []).map((field) => ({
            ...field,
            // 0 and false are values; only a missing value is a dash.
            text: field.value === undefined || field.value === null || field.value === '' ? '—' : String(field.value)
        }));
    }
    get viewActions() {
        return (this.actions || []).map((action) => ({
            name: action.name,
            label: action.label,
            variant: action.variant || 'neutral',
            disabled: Boolean(action.disabled)
        }));
    }
    get hasFields() {
        return this.viewFields.length > 0;
    }
    get hasActions() {
        return this.viewActions.length > 0;
    }

    handleAction(event) {
        const { name } = event.target.dataset;
        this.dispatchEvent(new CustomEvent('action', { detail: { name } }));
    }
}
