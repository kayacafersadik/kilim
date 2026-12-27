import { LightningElement, api } from 'lwc';
import { initialsOf, toneOf } from 'c/kilimFormat';

/** The initials of a name on a tone. Decoration: show the name itself beside it. */
export default class KilimAvatar extends LightningElement {
    @api name;
    /** a tone or a status; stone by default */
    @api tone;

    get initials() {
        return initialsOf(this.name);
    }
    get avatarClass() {
        return `kilim-avatar kilim-tone-${toneOf(this.tone)}`;
    }
}
