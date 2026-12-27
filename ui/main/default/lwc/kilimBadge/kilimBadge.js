import { LightningElement, api } from 'lwc';
import labelInfo from '@salesforce/label/c.Kilim_Info';
import labelSuccess from '@salesforce/label/c.Kilim_Success';
import labelWarning from '@salesforce/label/c.Kilim_Warning';
import labelError from '@salesforce/label/c.Kilim_Error';

// Each status has its own mark, so it does not depend on colour. Neutral has none.
const STATUS = {
    info: { mark: 'i', name: labelInfo },
    success: { mark: '✓', name: labelSuccess },
    warning: { mark: '!', name: labelWarning },
    error: { mark: '✕', name: labelError }
};

/** A short status in a tinted pill. */
export default class KilimBadge extends LightningElement {
    @api label;
    /** neutral (default), info, success, warning or error */
    @api variant = 'neutral';

    get status() {
        return STATUS[this.variant];
    }
    get badgeClass() {
        return `kilim-badge kilim-${this.status ? this.variant : 'neutral'}`;
    }
}
