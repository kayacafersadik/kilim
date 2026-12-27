import { LightningElement, api } from 'lwc';
import { safeHref } from 'c/kilimFormat';
import labelUp from '@salesforce/label/c.Kilim_Up';
import labelDown from '@salesforce/label/c.Kilim_Down';
import labelNoChange from '@salesforce/label/c.Kilim_NoChange';

// Up is not always good, so a direction has an arrow and no status colour.
const DIRECTIONS = {
    up: { mark: '▲', name: labelUp },
    down: { mark: '▼', name: labelDown },
    flat: { mark: '▬', name: labelNoChange }
};

const isPresent = (value) => value !== undefined && value !== null && value !== '';

/** One number with its name. A link with "href", or a button that fires "select" with "clickable". */
export default class KilimStatTile extends LightningElement {
    @api label;
    @api value;
    @api delta;
    /** up, down or flat */
    @api deltaDirection;
    @api href;
    @api clickable = false;
    /** a short line under the number */
    @api note;
    /** [{ value, tone }] drawn as a share bar; tone is accent (default), warning or muted. Put the meaning in "note". */
    @api segments;

    get bar() {
        const parts = (this.segments || []).map((segment) => ({ ...segment, value: Math.max(Number(segment.value) || 0, 0) }));
        const total = parts.reduce((sum, part) => sum + part.value, 0);
        if (!total) {
            return this.segments ? [] : undefined;
        }
        return parts.map((part, index) => ({
            key: `part-${index}`,
            partClass: `kilim-part kilim-${part.tone || 'accent'}`,
            style: `flex-grow: ${part.value / total}`
        }));
    }

    get hasDelta() {
        return isPresent(this.delta);
    }
    get direction() {
        return DIRECTIONS[this.deltaDirection];
    }
    get tileClass() {
        return this.link || this.clickable ? 'kilim-tile kilim-active' : 'kilim-tile';
    }
    get link() {
        return safeHref(this.href);
    }
    get actionName() {
        const name = [this.label, this.value].filter(isPresent).join(': ');
        const delta = this.hasDelta ? [this.direction?.name, this.delta].filter(isPresent).join(' ') : '';
        return [name, delta, this.note].filter(isPresent).join(', ');
    }

    handleSelect() {
        this.dispatchEvent(new CustomEvent('select'));
    }
}
