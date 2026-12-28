// The agent recipe must not drift from the component it describes.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../../../../../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

describe('shelf agent recipe', () => {
    const recipe = () => read('docs/shelf-recipe.md');

    it('names every record page property of the component', () => {
        const meta = read('shelf/main/default/lwc/kilimShelf/kilimShelf.js-meta.xml');
        const properties = [...meta.matchAll(/<property name="(\w+)"/g)].map((match) => match[1]);
        expect(properties.length).toBeGreaterThan(0);
        properties.forEach((name) => expect(recipe()).toContain(`\`${name}\``));
    });

    it('names a permission set and source folders that exist', () => {
        expect(fs.existsSync(path.join(root, 'shelf/main/default/permissionsets/Kilim_Shelf.permissionset-meta.xml'))).toBe(true);
        expect(recipe()).toContain('--name Kilim_Shelf');
        expect(recipe()).toContain('--on-behalf-of');
        const folders = [...recipe().matchAll(/--source-dir (\w+)/g)].map((match) => match[1]);
        expect(folders).toEqual(expect.arrayContaining(['files', 'player', 'shelf', 'tr']));
        folders.forEach((folder) => expect(fs.existsSync(path.join(root, folder))).toBe(true));
    });

    it('installs everything the Turkish labels refer to before deploying them', () => {
        const deployed = [...recipe().matchAll(/--source-dir (\w+)/g)].map((match) => match[1]);
        expect(deployed.slice(0, deployed.indexOf('tr'))).toEqual(expect.arrayContaining(['files', 'player', 'shelf', 'ui', 'flow', 'records']));
        expect(recipe()).toContain('Translation Workbench');
    });

    it('is linked from the shelf documentation', () => {
        expect(read('docs/shelf.md')).toContain('(shelf-recipe.md)');
    });
});
