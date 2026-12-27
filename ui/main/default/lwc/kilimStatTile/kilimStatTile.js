import { LightningElement, api } from 'lwc';
import { safeHref, toneOf } from 'c/kilimFormat';
import labelUp from '@salesforce/label/c.Kilim_Up';
import labelDown from '@salesforce/label/c.Kilim_Down';
import labelNoChange from '@salesforce/label/c.Kilim_NoChange';

// Up is not always good, so a direction has an arrow and no status colour.
const DIRECTIONS = {
    up: { mark: '▲', name: labelUp },
    down: { mark: '▼', name: labelDown },
    flat: { mark: '▬', name: labelNoChange }
};

// Tones of the bar itself; any other name is a tone or a status.
const PLAIN_TONES = ['accent', 'muted'];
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
    /** [{ value, tone, label }] drawn as a share bar; tone is accent (default), warning, muted or a tone name. Put the meaning in "note" or use "legend". */
    @api segments;
    /** lists the labelled segments under the bar */
    @api legend = false;
    /** one or two characters shown beside the number, on "tone" */
    @api mark;
    /** a tone or a status for "mark" and "trend" */
    @api tone = 'indigo';
    /** numbers drawn as small bars, oldest first. Decoration: say the change with "delta". */
    @api trend;
    /** success, error or another status; without it a delta has no colour */
    @api deltaVariant;

    get symbolClass() {
        return `kilim-symbol kilim-tone-${toneOf(this.tone)}`;
    }
    get sparkClass() {
        return `kilim-spark kilim-tone-${toneOf(this.tone)}`;
    }
    get deltaClass() {
        return this.deltaVariant ? `kilim-delta kilim-colored kilim-tone-${toneOf(this.deltaVariant)}` : 'kilim-delta';
    }
    get spark() {
        const values = (this.trend || []).map((value) => Math.max(Number(value) || 0, 0));
        const top = Math.max(...values, 0);
        return values.length
            ? values.map((value, index) => ({ key: `point-${index}`, style: `height: ${top ? Math.round((value / top) * 100) : 0}%` }))
            : undefined;
    }

    get keys() {
        const named = this.legend ? (this.segments || []).filter((segment) => segment.label) : [];
        return named.map((segment, index) => ({
            key: `key-${index}`,
            keyClass: `kilim-key kilim-tone-${toneOf(segment.tone)}`,
            text: `${segment.label} ${segment.value}`
        }));
    }
    get hasKeys() {
        return this.keys.length > 0;
    }

    get bar() {
        const parts = (this.segments || []).map((segment) => ({ ...segment, value: Math.max(Number(segment.value) || 0, 0) }));
        const total = parts.reduce((sum, part) => sum + part.value, 0);
        if (!total) {
            return this.segments ? [] : undefined;
        }
        return parts.map((part, index) => ({
            key: `part-${index}`,
            partClass:
                part.tone && !PLAIN_TONES.includes(part.tone)
                    ? `kilim-part kilim-${part.tone} kilim-tone-${toneOf(part.tone)}`
                    : `kilim-part kilim-${part.tone || 'accent'}`,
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
        const tile = this.link || this.clickable ? 'kilim-tile kilim-active' : 'kilim-tile';
        return `${tile} kilim-tone-${toneOf(this.tone)}`;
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
