import { LightningElement, api } from 'lwc';
import { toneOf } from 'c/kilimFormat';
import labelInfo from '@salesforce/label/c.Kilim_Info';
import labelSuccess from '@salesforce/label/c.Kilim_Success';
import labelWarning from '@salesforce/label/c.Kilim_Warning';
import labelError from '@salesforce/label/c.Kilim_Error';

// Each status has its own icon, so it does not depend on colour. Neutral has none.
const STATUS = {
    info: { icon: 'M12 3a9 9 0 1 0 .01 0zM12 11v6M12 7.5v.01', name: labelInfo },
    success: { icon: 'M5 12l5 5 9-10', name: labelSuccess },
    warning: { icon: 'M12 4l9 16H3zM12 10v4M12 17v.01', name: labelWarning },
    error: { icon: 'M6 6l12 12M18 6L6 18', name: labelError }
};

/** A short status in a filled label. */
export default class KilimBadge extends LightningElement {
    @api label;
    /** neutral (default), info, success, warning, error, or a tone: indigo, teal, plum, walnut, green, madder, saffron, stone */
    @api variant = 'neutral';

    get status() {
        return STATUS[this.variant];
    }
    get badgeClass() {
        return `kilim-badge kilim-${this.status ? this.variant : 'neutral'} kilim-tone-${toneOf(this.variant)}`;
    }
}
