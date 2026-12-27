import { LightningElement, api } from 'lwc';
import labelPath from '@salesforce/label/c.Kilim_StagePath';
import labelDone from '@salesforce/label/c.Kilim_StageDone';
import labelCurrent from '@salesforce/label/c.Kilim_StageCurrent';
import labelUpcoming from '@salesforce/label/c.Kilim_StageUpcoming';
import labelWon from '@salesforce/label/c.Kilim_StageWon';
import labelLost from '@salesforce/label/c.Kilim_StageLost';

// Each state has its own mark and name, so it does not depend on colour.
// "shown" puts the name on screen; the others are for screen readers only.
const STATES = {
    done: { mark: '✓', name: labelDone },
    current: { mark: '●', name: labelCurrent },
    upcoming: { mark: '○', name: labelUpcoming },
    won: { mark: '★', name: labelWon, shown: true },
    lost: { mark: '✕', name: labelLost, shown: true }
};

/** The stages of a process and where it is. With "selectable" each stage is a button that fires "select". */
export default class KilimStagePath extends LightningElement {
    /** [{ value, label }] in order */
    @api stages = [];
    /** value of the current stage, or of the stage where it ended */
    @api current;
    /** won or lost, when the process has ended */
    @api outcome;
    @api selectable = false;
    /** name of the list for screen readers */
    @api label = labelPath;

    /** Won or lost on a stage that is not in the list: said after the path. */
    get endedElsewhere() {
        const state = STATES[this.outcome];
        if (!state?.shown || this.items.some((item) => item.ariaCurrent)) {
            return undefined;
        }
        return { ...state, endedClass: `kilim-ended kilim-ended-${this.outcome}` };
    }

    get items() {
        const stages = this.stages || [];
        const ended = this.outcome === 'won' || this.outcome === 'lost';
        let at = stages.findIndex((stage) => stage.value === this.current);
        if (at < 0 && this.outcome === 'won') {
            at = stages.length - 1;
        }
        return stages.map((stage, index) => {
            let state = 'upcoming';
            if (index === at) {
                state = ended ? this.outcome : 'current';
            } else if (index < at) {
                state = 'done';
            }
            return {
                ...stage,
                ...STATES[state],
                shown: Boolean(STATES[state].shown),
                itemClass: `kilim-stage kilim-${state}`,
                ariaCurrent: index === at ? 'step' : null
            };
        });
    }

    handleSelect(event) {
        const { value } = this.items[Number(event.currentTarget.dataset.index)];
        this.dispatchEvent(new CustomEvent('select', { detail: { value } }));
    }
}
