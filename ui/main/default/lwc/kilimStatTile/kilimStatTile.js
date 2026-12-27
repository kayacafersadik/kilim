import { LightningElement, api } from 'lwc';
import labelUp from '@salesforce/label/c.Kilim_Up';
import labelDown from '@salesforce/label/c.Kilim_Down';
import labelNoChange from '@salesforce/label/c.Kilim_NoChange';

// Up is not always good, so a direction has an arrow and no status colour.
const DIRECTIONS = {
    up: { mark: '▲', name: labelUp },
    down: { mark: '▼', name: labelDown },
    flat: { mark: '▬', name: labelNoChange }
};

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
        return this.delta !== undefined && this.delta !== null && this.delta !== '';
    }
    get direction() {
        return DIRECTIONS[this.deltaDirection];
    }
    get tileClass() {
        return this.href || this.clickable ? 'tile active' : 'tile';
    }
    get actionName() {
        return `${this.label}: ${this.value}`;
    }

    handleSelect() {
        this.dispatchEvent(new CustomEvent('select'));
    }
}
