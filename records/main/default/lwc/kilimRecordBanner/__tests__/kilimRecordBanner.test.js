import { createElement } from 'lwc';
import KilimRecordBanner from 'c/kilimRecordBanner';
import { getRecord } from 'lightning/uiRecordApi';

jest.mock(
    'lightning/uiRecordApi',
    () => {
        const { createLdsTestWireAdapter } = require('@salesforce/sfdx-lwc-jest');
        return { getRecord: createLdsTestWireAdapter(jest.fn()) };
    },
    { virtual: true }
);
jest.mock('@salesforce/label/c.Kilim_BannerMore', () => ({ default: '+{0} more' }), { virtual: true });
jest.mock('@salesforce/label/c.Kilim_BannerLess', () => ({ default: 'Show less' }), { virtual: true });

const RULES = {
    errorRules: 'Overdue__c=true: Invoice overdue by {Days__c} days',
    warningRules: 'Phone=: No phone number; Ending__c=true: Contract is ending',
    infoRules: 'Type=Partner: Sold through a partner'
};

const field = (value, displayValue = null) => ({ value, displayValue });
const record = (changes) => ({
    fields: {
        Overdue__c: field(true),
        Days__c: field(18, '18'),
        Phone: field(null),
        Ending__c: field(false),
        Type: field('Partner'),
        ...changes
    }
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function mount(props = RULES) {
    const element = createElement('c-kilim-record-banner', { is: KilimRecordBanner });
    Object.assign(element, { recordId: '001000000000001', objectApiName: 'Account', ...props });
    document.body.appendChild(element);
    await flush();
    return element;
}
async function emit(data) {
    getRecord.emit(data);
    await flush();
}
const q = (element, selector) => element.shadowRoot.querySelector(selector);
const all = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const lead = (element) => q(element, '.kilim-lead');
const message = (element) => q(element, '.kilim-lead strong').textContent;

describe('c-kilim-record-banner', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('asks for the fields the rules name, as optional fields of the object', async () => {
        await mount();

        expect(getRecord.getLastConfig()).toEqual({
            recordId: '001000000000001',
            optionalFields: [
                'Account.Overdue__c',
                'Account.Days__c',
                'Account.Phone',
                'Account.Ending__c',
                'Account.Type',
                'Account.Days__r.Name'
            ]
        });
    });

    it('shows nothing before the record arrives, without rules or without a match', async () => {
        const waiting = await mount();
        expect(q(waiting, '.kilim-band')).toBeNull();

        const empty = await mount({});
        await emit(record());
        expect(q(empty, '.kilim-band')).toBeNull();

        const unmatched = await mount({ errorRules: 'Type=Customer: Never' });
        await emit(record());
        expect(q(unmatched, '.kilim-band')).toBeNull();
    });

    it('shows nothing when the record cannot be read', async () => {
        const element = await mount();
        await emit(record());
        getRecord.error();
        await flush();

        expect(q(element, '.kilim-band')).toBeNull();
    });

    it('leads with the most severe match, as an alert with an icon and a spoken name', async () => {
        const element = await mount();
        await emit(record());

        expect(message(element)).toBe('Invoice overdue by 18 days');
        expect(lead(element).getAttribute('role')).toBe('alert');
        expect(lead(element).querySelector('.kilim-sr-only').textContent).toBe('c.Kilim_Error: ');
        expect(lead(element).querySelector('svg path').getAttribute('d')).toBeTruthy();
        expect(q(element, '.kilim-band').classList).toContain('kilim-tone-madder');
    });

    it('is a status, not an alert, when the lead is not an error', async () => {
        const element = await mount();
        await emit(record({ Overdue__c: field(false) }));

        expect(message(element)).toBe('No phone number');
        expect(lead(element).getAttribute('role')).toBe('status');
        expect(q(element, '.kilim-band').classList).toContain('kilim-tone-saffron');
    });

    it('draws one hidden thread per match in its severity tone', async () => {
        const element = await mount();
        await emit(record());

        expect(q(element, '.kilim-warp').getAttribute('aria-hidden')).toBe('true');
        expect(all(element, '.kilim-warp i').map((thread) => thread.className)).toEqual([
            'kilim-tone-madder',
            'kilim-tone-saffron',
            'kilim-tone-indigo'
        ]);
    });

    it('counts the other matches and opens and closes their list', async () => {
        const element = await mount();
        await emit(record({ Ending__c: field(true) }));
        const button = q(element, 'button');

        expect(button.textContent).toBe('+3 more');
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(q(element, 'ul').hidden).toBe(true);

        button.click();
        await flush();
        expect(button.textContent).toBe('Show less');
        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(q(element, 'ul').hidden).toBe(false);
        expect(all(element, 'li span:not(.kilim-sr-only)').map((item) => item.textContent)).toEqual([
            'No phone number',
            'Contract is ending',
            'Sold through a partner'
        ]);

        button.click();
        await flush();
        expect(q(element, 'ul').hidden).toBe(true);
    });

    it('has no button for a single match', async () => {
        const element = await mount({ errorRules: RULES.errorRules });
        await emit(record());

        expect(q(element, 'button')).toBeNull();
        expect(q(element, 'ul')).toBeNull();
    });

    it('forgets the previous record and closes the list when the page changes record', async () => {
        const element = await mount();
        await emit(record());
        q(element, 'button').click();
        await flush();

        element.recordId = '001000000000002';
        await flush();
        expect(q(element, '.kilim-band')).toBeNull();

        await emit(record());
        expect(q(element, 'button').getAttribute('aria-expanded')).toBe('false');
    });

    it('announces an error that replaces a warning as a new alert', async () => {
        const element = await mount();
        await emit(record({ Overdue__c: field(false) }));
        const status = lead(element);

        await emit(record());

        expect(lead(element)).not.toBe(status);
        expect(lead(element).getAttribute('role')).toBe('alert');
    });

    it('keeps the same status element when a warning turns into information', async () => {
        const element = await mount();
        await emit(record({ Overdue__c: field(false) }));
        const status = lead(element);

        await emit(record({ Overdue__c: field(false), Phone: field('555') }));

        expect(message(element)).toBe('Sold through a partner');
        expect(lead(element)).toBe(status);
    });

    it('follows the record when it is saved', async () => {
        const element = await mount();
        await emit(record());
        await emit(record({ Overdue__c: field(false), Phone: field('555'), Type: field('Customer') }));

        expect(q(element, '.kilim-band')).toBeNull();

        await emit(record({ Days__c: field(2, '2') }));
        expect(message(element)).toBe('Invoice overdue by 2 days');
    });
});
