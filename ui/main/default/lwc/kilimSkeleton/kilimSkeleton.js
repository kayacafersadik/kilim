import { LightningElement, api } from 'lwc';
import labelLoading from '@salesforce/label/c.Kilim_Loading';

/** Grey bars in place of content that is still loading. */
export default class KilimSkeleton extends LightningElement {
    /** 1 to 12, default 3 */
    @api lines = 3;
    /** What a screen reader says. */
    @api label;

    get spoken() {
        return this.label || labelLoading;
    }
    get bars() {
        const count = Number(this.lines);
        const length = Number.isFinite(count) ? Math.min(Math.max(Math.round(count), 1), 12) : 3;
        return Array.from({ length }, (unused, index) => index);
    }
}
