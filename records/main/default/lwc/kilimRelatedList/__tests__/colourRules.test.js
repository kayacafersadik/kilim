import { parseColourRules } from '../colourRules';

const KEYS = ['Status__c', 'Amount__c', 'Done__c'];
const parse = (text) => parseColourRules(text, KEYS);

describe('colour rules', () => {
    it('reads fields, values and tones', () => {
        expect(parse('Status__c: Paid=green, Open=saffron; Done__c: true=teal')).toEqual({
            Status__c: { Paid: 'green', Open: 'saffron' },
            Done__c: { true: 'teal' }
        });
    });

    it('takes every Kilim tone, however it is written, and any case of a field name', () => {
        const tones = ['indigo', 'teal', 'plum', 'walnut', 'green', 'madder', 'saffron', 'stone'];
        const rules = tones.map((tone) => `v${tone}=${tone.toUpperCase()}`).join(',');
        expect(parse(`status__C : ${rules} ;`).Status__c).toEqual(Object.fromEntries(tones.map((tone) => [`v${tone}`, tone])));
    });

    it('keeps spaces inside a value and adds up two rules of one field', () => {
        expect(parse('Status__c: In progress = indigo; Status__c: Time: late=madder')).toEqual({
            Status__c: { 'In progress': 'indigo', 'Time: late': 'madder' }
        });
    });

    it.each([undefined, null, '', ';;', 'Status__c', ':Paid=green', 'Status__c:'])('is empty for %p', (text) => {
        expect(parse(text)).toEqual({});
    });

    it('ignores a bad rule or pair and keeps the good ones', () => {
        const text = 'Nope__c: a=green; constructor: a=green; Status__c: Paid=pink, =teal, Open, a=b=teal, Late=madder; junk';
        expect(parse(text)).toEqual({ Status__c: { Late: 'madder' } });
    });
});
