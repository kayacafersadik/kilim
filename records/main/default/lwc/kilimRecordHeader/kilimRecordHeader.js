import { LightningElement, api } from 'lwc';
import { formatDate, formatNumber, safeHref } from 'c/kilimFormat';
import labelActions from '@salesforce/label/c.Kilim_Actions';

const FORMATS = { date: formatDate, number: formatNumber };
const isBlank = (value) => value === undefined || value === null || value === '';

/** The top of a record page: name, status, key fields and actions. Fires "action" { name }. */
export default class KilimRecordHeader extends LightningElement {
    labels = { actions: labelActions };

    @api title;
    @api subtitle;
    @api badgeLabel;
    /** neutral (default), info, success, warning or error */
    @api badgeVariant;
    /**
     * [{ label, value, type: text|date|number, href }]; a date is an ISO date, date and time, or epoch milliseconds.
     * A href that is not relative, http, https, mailto or tel is shown as text.
     */
    @api fields = [];
    /** [{ name, label, variant, disabled }]; variant is a lightning-button variant */
    @api actions = [];

    /** Up to two letters from the title, as a small mark beside it. */
    get initials() {
        return String(this.title || '')
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((word) => Array.from(word)[0].toLocaleUpperCase())
            .join('');
    }
    get viewFields() {
        return (this.fields || []).map((field, index) => ({
            label: field.label,
            // Labels may repeat or be missing.
            key: `field-${index}`,
            href: safeHref(field.href),
            // 0 and false are values; only a missing value is a dash.
            text: isBlank(field.value) ? '—' : (FORMATS[field.type] || String)(field.value)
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
