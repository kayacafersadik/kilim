import { MOST_ROWS, readTable, matchColumns, readValue, buildRow, importText, sameEmail, columnNames } from '../importParser';

const COLUMNS = [
    { key: 'LastName', label: 'Last Name', type: 'text', createable: true, required: true },
    { key: 'FirstName', label: 'First Name', type: 'text', createable: true },
    { key: 'Email', label: 'Email', type: 'text', email: true, createable: true },
    { key: 'Birthdate', label: 'Birthdate', type: 'date', createable: true },
    { key: 'Score__c', label: 'Score', type: 'number', createable: true },
    { key: 'Active__c', label: 'Active', type: 'checkbox', createable: true },
    {
        key: 'Level__c',
        label: 'Level',
        type: 'picklist',
        createable: true,
        options: [
            { label: 'Primary', value: 'P1' },
            { label: 'Secondary', value: 'P2' }
        ]
    },
    { key: 'ReportsToId', label: 'Reports To', type: 'reference', createable: true },
    { key: 'CreatedDate', label: 'Created Date', type: 'datetime', createable: false }
];
const column = (key) => COLUMNS.find((item) => item.key === key);
const read = (key, text, locale = 'en-US') => readValue(column(key), text, locale);

describe('readTable', () => {
    it('reads tab-separated text, with its headings, trimmed and without blank lines', () => {
        expect(readTable('﻿Last Name\tEmail\r\n Kara \tk@example.com\r\n\r\nDemir\t\r\n')).toEqual({
            headings: ['Last Name', 'Email'],
            lines: [
                ['Kara', 'k@example.com'],
                ['Demir', '']
            ]
        });
    });

    it('finds a comma or a semicolon from the heading line', () => {
        expect(readTable('a,b\n1,2').lines).toEqual([['1', '2']]);
        expect(readTable('a;b\n1,5;2').lines).toEqual([['1,5', '2']]);
        expect(readTable('"x;y",b,c\n1,2,3').headings).toEqual(['x;y', 'b', 'c']);
    });

    it.each(['\nLast Name,Email\nKara,k@x.com', '\r\n  \r\nLast Name;Email\r\nKara;k@x.com', '\n\nLast Name\tEmail\nKara\tk@x.com'])(
        'finds the delimiter of the heading line after empty lines: %j',
        (text) => {
            expect(readTable(text)).toEqual({ headings: ['Last Name', 'Email'], lines: [['Kara', 'k@x.com']] });
        }
    );

    it.each([
        ['Amount\n1,5\n20,75', ['1,5', '20,75']],
        ['Description\nHello, world', ['Hello, world']],
        ['Last Name\nSmith; John\n"Kara, Jr."', ['Smith; John', 'Kara, Jr.']],
        ['Email\nada@example,com', ['ada@example,com']]
    ])('keeps one column whole when the heading line has no delimiter: %j', (text, values) => {
        expect(readTable(text).lines).toEqual(values.map((value) => [value]));
    });

    it('keeps delimiters, quotes and line breaks inside quoted values', () => {
        expect(readTable('a,b\n"Kara, Mert","said ""hi""\nthen left"').lines).toEqual([['Kara, Mert', 'said "hi"\nthen left']]);
    });

    it('takes a quote that does not wrap the whole value as text', () => {
        expect(readTable('a\tb\n"Bob" the builder\t5" pipe').lines).toEqual([['"Bob" the builder', '5" pipe']]);
        expect(readTable('a\tb\n"open\tx').lines).toEqual([['"open', 'x']]);
    });

    it('gives each line a value for every heading and no more', () => {
        expect(readTable('a,b\n1\n1,2,3').lines).toEqual([
            ['1', ''],
            ['1', '2']
        ]);
    });

    it('says why nothing can be read', () => {
        expect(readTable('')).toEqual({ error: 'noRows' });
        expect(readTable('Last Name,Email\n\n')).toEqual({ error: 'noRows' });
        expect(readTable('a,b\n"open,1')).toEqual({ error: 'unreadable' });
        expect(readTable('PK\u0003\u0004\u0000\u0000')).toEqual({ error: 'unreadable' });
        expect(readTable('a,b\nAyd�n,2')).toEqual({ error: 'unreadable' });
    });
});

describe('columnNames', () => {
    it('gives every column that can be chosen a name of its own', () => {
        const lines = [['1', '2', '3', '', '4']];
        expect(columnNames(['Phone', 'Phone (2)', 'Phone', '', ''], lines, 'Column {0}')).toEqual([
            'Phone',
            'Phone (2)',
            'Phone (3)',
            '',
            'Column 5'
        ]);
    });
});

describe('matchColumns', () => {
    it('matches by label or API name, ignoring case', () => {
        expect(matchColumns(['last name', 'EMAIL', 'score__c', 'Note'], COLUMNS, 'en-US')).toEqual({ LastName: 0, Email: 1, Score__c: 2 });
        expect(matchColumns(['EMAIL'], COLUMNS, 'tr-TR')).toEqual({ Email: 0 });
    });

    it('offers no lookup and no column a new row cannot fill, and uses a column once', () => {
        expect(matchColumns(['Reports To', 'Created Date', 'Email', 'email'], COLUMNS, 'en-US')).toEqual({ Email: 2 });
    });
});

describe('readValue', () => {
    it('leaves an empty value out', () => {
        COLUMNS.forEach((item) => expect(readValue(item, '', 'en-US')).toEqual({ value: undefined }));
    });

    it.each([
        ['en-US', '2026-03-05', '2026-03-05'],
        ['en-US', '3/5/2026', '2026-03-05'],
        ['tr-TR', '5.03.2026', '2026-03-05'],
        ['tr-TR', '2026-03-05', '2026-03-05'],
        ['en-GB', '05/03/2026', '2026-03-05']
    ])('reads a date in %s: %s', (locale, text, value) => {
        expect(read('Birthdate', text, locale)).toEqual({ value });
    });

    it.each([
        ['ko-KR', '2026. 3. 5.'],
        ['hu-HU', '2026. 03. 05.'],
        ['hr-HR', '05. 03. 2026.'],
        ['lv-LV', '5.03.2026.'],
        ['bg-BG', '5.03.2026 г.'],
        ['bg-BG', '5.03.2026']
    ])('reads a date the way %s writes it, with what it puts after it: %s', (locale, text) => {
        expect(read('Birthdate', text, locale)).toEqual({ value: '2026-03-05' });
    });

    it.each([
        ['en-US', '31/12/2026'],
        ['en-US', '2/30/2026'],
        ['en-US', '3/5/26'],
        ['tr-TR', '3/5/2026'],
        ['en-US', 'tomorrow']
    ])('keeps a date it cannot read in %s: %s', (locale, text) => {
        expect(read('Birthdate', text, locale)).toEqual({ value: text, reason: 'date' });
    });

    it.each([
        ['en-US', '1,234.5', '1234.5'],
        ['en-US', '-12', '-12'],
        ['en-US', '1234567', '1234567'],
        ['tr-TR', '1.234,50', '1234.50'],
        ['tr-TR', '0,5', '0.5'],
        ['en-IN', '12,34,567', '1234567'],
        ['fr-FR', '1 234,5', '1234.5']
    ])('reads a number in %s: %s', (locale, text, value) => {
        expect(read('Score__c', text, locale)).toEqual({ value });
    });

    it.each([
        ['tr-TR', '1.5'],
        ['en-US', '1,5'],
        ['en-US', '$5'],
        ['en-US', '12%'],
        ['en-US', '1e3'],
        ['en-US', 'ten']
    ])('keeps a number it cannot read in %s: %s', (locale, text) => {
        expect(read('Score__c', text, locale)).toEqual({ value: text, reason: 'number' });
    });

    it('reads a checkbox as yes or no, and says when it is neither', () => {
        ['TRUE', 'yes', '1'].forEach((text) => expect(read('Active__c', text)).toEqual({ value: true }));
        ['false', 'No', '0'].forEach((text) => expect(read('Active__c', text)).toEqual({ value: false }));
        expect(read('Active__c', 'maybe')).toEqual({ value: 'maybe', reason: 'checkbox' });
    });

    it('takes a picklist value or label', () => {
        expect(read('Level__c', 'P2')).toEqual({ value: 'P2' });
        expect(read('Level__c', 'primary')).toEqual({ value: 'P1' });
        expect(read('Level__c', 'Third')).toEqual({ value: 'Third', reason: 'picklist' });
    });

    it('keeps text as typed', () => {
        expect(read('LastName', "O'Neil, Jr.")).toEqual({ value: "O'Neil, Jr." });
    });

    it.each([
        ['kaan.demir(at)example.com', 'kaan.demir@example.com'],
        ['kaan.demir [AT] example.com', 'kaan.demir@example.com'],
        ['kaan @example.com', 'kaan@example.com'],
        ['kaan@example,com', 'kaan@example.com'],
        ['kaan.demir@exam ple.com', 'kaan.demir@example.com'],
        ['kaan demir (at) example . com', 'kaandemir@example.com'],
        ['kaan@example.c om', 'kaan@example.com']
    ])('offers a corrected address for %s', (text, suggestion) => {
        expect(read('Email', text)).toEqual({ value: text, reason: 'email', suggestion });
    });

    it('accepts an address, and offers nothing when it cannot tell what was meant', () => {
        expect(read('Email', 'a.b+c@mail.example.co')).toEqual({ value: 'a.b+c@mail.example.co' });
        ['kaan', 'kaan at example.com', 'a@x.com, b@y.com', 'a@x.com b@y.com', 'a@b', 'a..b@x.com'].forEach((text) =>
            expect(read('Email', text)).toEqual({ value: text, reason: 'email' })
        );
    });

    it.each(['ada@x.com thanks', 'ada@x.com. Thanks', 'ada@x.com, thanks', 'ada (at) x.com thanks', 'ada @ x.com thanks', 'ada@x.co uk team'])(
        'offers nothing when words follow an address that is already complete: %s',
        (text) => {
            expect(read('Email', text)).toEqual({ value: text, reason: 'email' });
        }
    );

    it('still joins what a space split off before a dot or after it inside an address', () => {
        expect(read('Email', 'ada@example .com').suggestion).toBe('ada@example.com');
        expect(read('Email', 'ada@example. com').suggestion).toBe('ada@example.com');
        expect(read('Email', 'ada@mail.example .com').suggestion).toBe('ada@mail.example.com');
    });

    it.each(['john,.doe@x.com', 'a. .b@x.com', 'kaan@example,.com', 'kaan(at)example..com'])('offers no address that would be refused once taken: %s', (text) => {
        expect(read('Email', text)).toEqual({ value: text, reason: 'email' });
    });

    it('compares addresses without regard to case', () => {
        expect(sameEmail('Ada@Example.com ')).toBe('ada@example.com');
        expect(sameEmail(undefined)).toBe('');
    });
});

describe('buildRow', () => {
    it('takes each matched column from the line and notes what it cannot read', () => {
        expect(buildRow(['Demir', 'x(at)y.com', 'nope', ''], COLUMNS, { LastName: 0, Email: 1, Score__c: 2, FirstName: 3 }, 'en-US')).toEqual({
            values: { LastName: 'Demir', Email: 'x(at)y.com', Score__c: 'nope' },
            issues: { Email: { reason: 'email', suggestion: 'x@y.com' }, Score__c: { reason: 'number' } }
        });
    });
});

describe('importText', () => {
    const options = { columns: COLUMNS, locale: 'en-US', pending: 0 };
    const table = (rows) => ['Last Name', ...Array.from({ length: rows }, (unused, index) => `n${index}`)].join('\n');

    it('returns the headings, the lines and which heading feeds which field', () => {
        expect(importText('Last Name\tNote\nKara\tx', options)).toEqual({
            headings: ['Last Name', 'Note'],
            lines: [['Kara', 'x']],
            feeds: { LastName: 0 }
        });
    });

    it('adds nothing when no column matches', () => {
        expect(importText('Surname\nKara', options)).toEqual({ error: 'noMatch' });
    });

    it('adds nothing over the limit, alone or with what is already pending', () => {
        expect(MOST_ROWS).toBe(200);
        expect(importText(table(200), options).lines).toHaveLength(200);
        expect(importText(table(201), options)).toEqual({ error: 'tooMany' });
        expect(importText(table(2), { ...options, pending: 199 })).toEqual({ error: 'tooMany' });
    });

    it('adds nothing when a line has more values than there are headings, and says which', () => {
        expect(importText('Last Name,Note\nKara,x\nAcme, Inc,a@x.com', options)).toEqual({ error: 'extraValues', row: 2 });
        expect(importText('Last Name\t\nKara\tx\ty', options)).toEqual({ error: 'extraValues', row: 1 });
    });

    it('takes empty values beyond the headings as nothing', () => {
        expect(importText('Last Name,Note\nKara,x,,', options).lines).toEqual([['Kara', 'x']]);
    });

    it('passes on why the text cannot be read', () => {
        expect(importText('Last Name', options)).toEqual({ error: 'noRows' });
    });
});
