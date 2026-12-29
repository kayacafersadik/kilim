// The agent recipe and the Turkish labels must not drift from the component they describe.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../../../../../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const all = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);

describe('related list agent recipe', () => {
    const recipe = () => read('docs/related-list-recipe.md');

    it('has one row for every record page property of the component, and no other', () => {
        const meta = read('records/main/default/lwc/kilimRelatedList/kilimRelatedList.js-meta.xml');
        const properties = all(meta, /<property name="(\w+)"/g);
        const section = recipe().split('## Properties')[1]?.split('\n## ')[0] || '';
        expect(properties.length).toBeGreaterThan(0);
        expect(all(section, /^\| `(\w+)` \|/gm).sort()).toEqual([...properties].sort());
    });

    it('states use, limits, permissions and setup', () => {
        ['## Use it when', '## Do not use it when', '## Limits', '## Permissions', '## Set up'].forEach((heading) =>
            expect(recipe()).toContain(heading)
        );
    });

    it('names every tone a colour rule can use', () => {
        const module = read('records/main/default/lwc/kilimRelatedList/colourRules.js');
        const tones = all(module.match(/const TONES = \[(.*?)\]/s)[1], /'(\w+)'/g);
        tones.forEach((tone) => expect(recipe()).toContain(`\`${tone}\``));
    });

    it('describes paste or import with the limits the parser applies', () => {
        const module = read('records/main/default/lwc/kilimRelatedList/importParser.js');
        const [, most] = module.match(/MOST_ROWS = (\d+)/);
        const section = recipe().split('## Paste or import')[1]?.split('\n## ')[0] || '';
        [`${most} rows`, 'Paste or import', '.csv', 'headings', 'lookup', 'duplicate', 'Skip this row', 'Add anyway', 'Save'].forEach(
            (word) => expect(section).toContain(word)
        );
    });

    it('states the file size the component refuses', () => {
        const component = read('records/main/default/lwc/kilimRelatedList/kilimRelatedList.js');
        const [, bytes] = component.match(/MOST_BYTES = (\d+)/);
        expect(recipe().split('## Paste or import')[1].split('\n## ')[0]).toContain(`${bytes / 1000000} MB`);
    });

    it('has a label for every text of the component, and no spare import label', () => {
        const used = ['kilimRelatedList', 'kilimDataList'].flatMap((name) =>
            all(read(`records/main/default/lwc/${name}/${name}.js`), /@salesforce\/label\/c\.(\w+)/g)
        );
        const defined = all(read('records/main/default/labels/CustomLabels.labels-meta.xml'), /<fullName>(\w+)/g);
        expect(used.filter((name) => !defined.includes(name))).toEqual([]);
        expect(defined.filter((name) => name.startsWith('Kilim_Import') && !used.includes(name))).toEqual([]);
    });

    it('names a permission set and source folders that exist, with what Turkish needs first', () => {
        expect(fs.existsSync(path.join(root, 'records/main/default/permissionsets/Kilim_Related_List.permissionset-meta.xml'))).toBe(true);
        expect(recipe()).toContain('--name Kilim_Related_List');
        expect(recipe()).toContain('--on-behalf-of');
        const folders = all(recipe(), /--source-dir (\w+)/g);
        folders.forEach((folder) => expect(fs.existsSync(path.join(root, folder))).toBe(true));
        expect(folders.slice(0, folders.indexOf('tr'))).toEqual(expect.arrayContaining(['ui', 'records', 'files', 'player', 'shelf', 'flow']));
        expect(recipe()).toContain('Translation Workbench');
    });

    it('is linked from the README', () => {
        expect(read('README.md')).toContain('(docs/related-list-recipe.md)');
    });
});

describe('records Turkish labels', () => {
    const entries = (file, block, name, value) =>
        Object.fromEntries(
            all(read(file), block).map((entry) => [entry.match(name)[1], (entry.match(value)[1].match(/\{\d\}/g) || []).sort()])
        );

    it('translates every label and keeps its placeholders', () => {
        const english = entries(
            'records/main/default/labels/CustomLabels.labels-meta.xml',
            /<labels>(.*?)<\/labels>/gs,
            /<fullName>(\w+)/,
            /<value>(.*?)<\/value>/s
        );
        const turkish = entries(
            'tr/main/default/translations/tr.translation-meta.xml',
            /<customLabels>(.*?)<\/customLabels>/gs,
            /<name>(\w+)/,
            /<label>(.*?)<\/label>/s
        );
        expect(Object.keys(english).length).toBeGreaterThan(0);
        expect(Object.fromEntries(Object.keys(english).map((name) => [name, turkish[name]]))).toEqual(english);
    });
});
