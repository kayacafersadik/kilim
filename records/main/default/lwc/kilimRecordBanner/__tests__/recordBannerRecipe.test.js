// The agent recipe must not drift from the component it describes.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../../../../../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const all = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);

describe('record banner agent recipe', () => {
    const recipe = () => read('docs/record-banner-recipe.md');

    it('has one row for every record page property of the component, and no other', () => {
        const meta = read('records/main/default/lwc/kilimRecordBanner/kilimRecordBanner.js-meta.xml');
        const properties = all(meta, /<property\b[^>]*?\sname=["'](\w+)["']/g);
        const section = recipe().split('## Properties')[1]?.split('\n## ')[0] || '';
        expect(properties.length).toBeGreaterThan(0);
        expect(all(section, /^\| `(\w+)` \|/gm).sort()).toEqual([...properties].sort());
    });

    it('says which fields a rule cannot use and what a lookup shows', () => {
        const limits = recipe().split('## Limits')[1]?.split('\n## ')[0] || '';
        ['BillingAddress', 'BillingCity', 'lookup'].forEach((word) => expect(limits).toContain(word));
    });

    it('states use, contract, rule syntax, limits, permissions, set up and check', () => {
        [
            '## Use it when',
            '## Do not use it when',
            '## Contract',
            '## Rule syntax',
            '## Limits',
            '## Permissions',
            '## Set up',
            '## Check'
        ].forEach((heading) => expect(recipe()).toContain(heading));
    });

    it('names source folders that exist and is linked from the README', () => {
        const folders = all(recipe(), /--source-dir (\w+)/g);
        expect(folders).toEqual(expect.arrayContaining(['ui', 'records']));
        folders.forEach((folder) => expect(fs.existsSync(path.join(root, folder))).toBe(true));
        expect(read('README.md')).toContain('(docs/record-banner-recipe.md)');
    });
});
