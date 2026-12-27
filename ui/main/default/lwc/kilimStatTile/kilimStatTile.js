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
        return [name, delta].filter(isPresent).join(', ');
    }

    handleSelect() {
        this.dispatchEvent(new CustomEvent('select'));
    }
}
