import { LightningElement, api } from 'lwc';
import { toneOf, statusOf } from 'c/kilimFormat';

/** A short status in a filled label. */
export default class KilimBadge extends LightningElement {
    @api label;
    /** neutral (default), info, success, warning, error, or a tone: indigo, teal, plum, walnut, green, madder, saffron, stone */
    @api variant = 'neutral';

    get status() {
        return statusOf(this.variant);
    }
    get badgeClass() {
        return `kilim-badge kilim-${this.status ? this.variant : 'neutral'} kilim-tone-${toneOf(this.variant)}`;
    }
}
