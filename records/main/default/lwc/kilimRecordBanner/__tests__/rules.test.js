import { fieldNames, matchRules } from '../rules';

// The shape of record.data.fields in a getRecord answer.
const field = (value, displayValue = null) => ({ value, displayValue });

const FIELDS = {
    Active__c: field(true, 'true'),
    Days_Overdue__c: field(18, '18'),
    Contract_End__c: field('2027-01-14'),
    Phone: field(null),
    Website: field(''),
    Type: field('Customer - Channel', 'Channel partner'),
    Name: field('Acme')
};

const messages = (rules) => matchRules(rules, FIELDS).map((match) => match.message);

describe('fieldNames', () => {
    it('lists every field of the conditions and placeholders once, ignoring case', () => {
        expect(
            fieldNames({
                error: 'Active__c=true: Late by {Days_Overdue__c} days',
                warning: 'Phone=: No phone for {Name}',
                info: 'active__c=false: Off; name=Acme: Us'
            })
        ).toEqual(['Active__c', 'Days_Overdue__c', 'Phone', 'Name', 'Days_Overdue__r.Name']);
    });

    it('also asks for the name behind a placeholder that may be a lookup', () => {
        expect(fieldNames({ info: 'AccountId=: {OwnerId} {Parent__c} {Name}; ReportsToId=x: y' })).toEqual([
            'AccountId',
            'OwnerId',
            'Parent__c',
            'Name',
            'ReportsToId',
            'Owner.Name',
            'Parent__r.Name'
        ]);
    });

    it('asks for nothing when a rule cannot be read', () => {
        expect(
            fieldNames({
                error: 'no equals sign; =true: no field; Name=Acme no colon; Name=Acme: ',
                warning: 'Owner.Name=Ada: related field; Name=Acme: hello {Owner.Name}',
                info: 'Bad Name=1: space; A,B=1: comma'
            })
        ).toEqual([]);
    });

    it('accepts missing and empty properties', () => {
        expect(fieldNames({})).toEqual([]);
        expect(fieldNames({ error: '', warning: undefined, info: null })).toEqual([]);
    });
});

describe('matchRules', () => {
    it('compares the stored value, not the displayed one', () => {
        expect(messages({ error: 'Type=Customer - Channel: stored; Type=Channel partner: shown' })).toEqual(['stored']);
    });

    it('matches a checkbox and a number as text', () => {
        expect(messages({ error: 'Active__c=true: on; Active__c=false: off; Days_Overdue__c=18: late' })).toEqual([
            'on',
            'late'
        ]);
    });

    it('matches a blank field with an empty value only', () => {
        expect(messages({ warning: 'Phone=: no phone; Website=: no site; Name=: no name; Phone=null: literal' })).toEqual([
            'no phone',
            'no site'
        ]);
    });

    it('matches the field name ignoring case and the value exactly', () => {
        expect(messages({ info: 'name=Acme: yes; Name=acme: no' })).toEqual(['yes']);
    });

    it('splits at the first equals sign and then the first colon', () => {
        expect(matchRules({ info: ' Name = Acme : Note: a=b ' }, FIELDS)).toEqual([
            { variant: 'info', message: 'Note: a=b' }
        ]);
    });

    it('orders by severity, then by rule order', () => {
        expect(
            matchRules({ info: 'Name=Acme: i', warning: 'Name=Acme: w1; Phone=: w2', error: 'Name=Acme: e' }, FIELDS)
        ).toEqual([
            { variant: 'error', message: 'e' },
            { variant: 'warning', message: 'w1' },
            { variant: 'warning', message: 'w2' },
            { variant: 'info', message: 'i' }
        ]);
    });

    it('fills placeholders with the displayed value, else the value', () => {
        expect(messages({ info: 'Name=Acme: {Type} / {name} / {Days_Overdue__c}d / [{Phone}]' })).toEqual([
            'Channel partner / Acme / 18d / []'
        ]);
    });

    it('writes an ISO date in the locale of the user', () => {
        expect(messages({ warning: 'Name=Acme: Ends on {Contract_End__c}' })).toEqual(['Ends on Jan 14, 2027']);
    });

    it('skips a rule that names a field which was not returned and keeps the others', () => {
        expect(
            messages({
                error: 'Hidden__c=: hidden condition; Name=Acme: hidden {Hidden__c}; Name=Acme: related {Owner.Name}',
                info: 'Name=Acme: still shown'
            })
        ).toEqual(['still shown']);
    });

    it('shows the name of a looked-up record, not its id', () => {
        const id = '005000000000001AAA';
        const related = (displayValue, fields) => ({ displayValue, value: { id, fields } });
        const lookups = {
            OwnerId: field(id),
            Owner: related('Ada Lovelace', {}),
            Parent__c: field(id),
            Parent__r: related(null, { Name: field('Acme Group') }),
            CaseId: field(id),
            Case: related(null, {}),
            ParentId: field(null),
            Parent: field(null),
            Tax_Id: field('12345')
        };
        const shownFor = (name) => matchRules({ info: `Tax_Id=12345: [{${name}}]` }, lookups).map((match) => match.message);

        expect(shownFor('ownerid')).toEqual(['[Ada Lovelace]']);
        expect(shownFor('Parent__c')).toEqual(['[Acme Group]']);
        expect(shownFor('ParentId')).toEqual(['[]']);
        // The related record has no name to show: the rule is left out rather than showing an id.
        expect(shownFor('CaseId')).toEqual([]);
    });

    it('never shows a record id for a lookup the answer gives no relationship for', () => {
        const only = {
            Id: field('006000000000001AAA'),
            ContactId: field('003000000000001AAA'),
            Buyer__c: field('a01000000000001AAA'),
            Code__c: field('ABCDEFGHIJKLMNOPQR')
        };
        const shownFor = (name) => matchRules({ info: `Id=006000000000001AAA: [{${name}}]` }, only).map((match) => match.message);

        expect(shownFor('ContactId')).toEqual([]);
        expect(shownFor('Buyer__c')).toEqual([]);
        // Any object's id is recognised: case, campaign, contract and a mixed-case one.
        ['500000000000001AAA', '701000000000001AAA', '800000000000001AAA', '005hs0000058mhWAAQ'].forEach((id) => {
            const fields = { ...only, CloneSourceId: field(id) };
            expect(matchRules({ info: 'Id=006000000000001AAA: [{CloneSourceId}]' }, fields)).toEqual([]);
        });
        // The record's own id and a text field that is not shaped like an id stay as they are.
        expect(shownFor('Id')).toEqual(['[006000000000001AAA]']);
        expect(shownFor('Code__c')).toEqual(['[ABCDEFGHIJKLMNOPQR]']);
    });

    it('shows nothing for no rules or no record fields', () => {
        expect(matchRules({}, FIELDS)).toEqual([]);
        expect(matchRules({ error: 'Phone=: x' }, undefined)).toEqual([]);
    });
});
