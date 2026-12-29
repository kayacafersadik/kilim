import { LightningElement, api, wire } from 'lwc';
import { getRecord } from 'lightning/uiRecordApi';
import { statusOf, toneOf } from 'c/kilimFormat';
import { fieldNames, matchRules } from './rules';
import labelMore from '@salesforce/label/c.Kilim_BannerMore';
import labelLess from '@salesforce/label/c.Kilim_BannerLess';

/**
 * What is urgent on a record: the most severe matching rule large, the others behind a count.
 * A rule is "Field=value: message"; see docs/record-banner-recipe.md. It reads the saved record only.
 */
export default class KilimRecordBanner extends LightningElement {
    @api objectApiName;
    @api errorRules;
    @api warningRules;
    @api infoRules;

    fields;
    open = false;
    requested = { key: '', list: undefined };
    currentId;

    // The page can hand this component another record: what was read for the last one must not stay up meanwhile.
    @api
    get recordId() {
        return this.currentId;
    }
    set recordId(value) {
        if (value !== this.currentId) {
            this.currentId = value;
            this.fields = undefined;
            this.open = false;
        }
    }

    get texts() {
        return { error: this.errorRules, warning: this.warningRules, info: this.infoRules };
    }

    // Optional fields: one the user cannot read, or that does not exist, is left out of the answer without an error.
    // The same list is handed out until it changes, so the record is not asked for again.
    get optionalFields() {
        const names = this.objectApiName ? fieldNames(this.texts).map((name) => `${this.objectApiName}.${name}`) : [];
        const key = names.join(',');
        if (key !== this.requested.key) {
            this.requested = { key, list: names.length ? names : undefined };
        }
        return this.requested.list;
    }

    @wire(getRecord, { recordId: '$recordId', optionalFields: '$optionalFields' })
    wiredRecord({ data, error }) {
        if (data) {
            this.fields = data.fields;
        } else if (error) {
            this.fields = undefined;
        }
    }

    get view() {
        const [lead, ...rest] = matchRules(this.texts, this.fields).map((match, key) => {
            const status = statusOf(match.variant);
            return { ...match, key, icon: status.icon, name: status.name, toneClass: `kilim-tone-${toneOf(match.variant)}` };
        });
        return (
            lead && {
                lead,
                rest,
                all: [lead, ...rest],
                // A list of one, keyed by severity: an error that replaces a warning is a new element, so it is announced.
                leads: [lead],
                bandClass: `kilim-band ${lead.toneClass}`,
                role: lead.variant === 'error' ? 'alert' : 'status',
                moreLabel: this.open ? labelLess : labelMore.replace('{0}', rest.length),
                hasRest: rest.length > 0
            }
        );
    }

    get expanded() {
        return String(this.open);
    }

    get closed() {
        return !this.open;
    }

    handleToggle() {
        this.open = !this.open;
    }
}
