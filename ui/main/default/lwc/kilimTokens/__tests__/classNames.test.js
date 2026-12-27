// Lightning's global CSS reaches into components: `.forceStyle.desktop .stage` once moved a whole
// component over the page. Every class of the kit is therefore prefixed.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../../../../..');
const files = ['ui', 'flow', 'records', 'demo', 'shelf', 'player'].flatMap((folder) => {
    const lwc = path.join(ROOT, folder, 'main/default/lwc');
    return fs.readdirSync(lwc).flatMap((component) =>
        fs
            .readdirSync(path.join(lwc, component))
            .filter((file) => /\.(css|html|js)$/.test(file))
            .map((file) => path.join(lwc, component, file))
    );
});

function classNames(file) {
    const source = fs.readFileSync(file, 'utf8');
    if (file.endsWith('.css')) {
        const rules = source.replace(/\/\*[\s\S]*?\*\/|@import[^;]*;/g, '');
        return [...rules.matchAll(/\.([a-zA-Z_][\w-]*)/g)].map((match) => match[1]);
    }
    if (file.endsWith('.html')) {
        return [...source.matchAll(/\sclass="([^"]*)"/g)].flatMap((match) => match[1].split(/\s+/));
    }
    // In scripts, classes are built in properties and getters whose name ends in "Class", or in "css".
    // Compared strings are not class names.
    const code = source.replace(/[!=]== '[^']*'/g, '');
    const values = [...code.matchAll(/(?:\w+Class|\bcss)(?::|\(\)\s*\{\s*return)\s*([^\n]*)/g)].map((match) => match[1]);
    return values.flatMap((value) =>
        [...value.matchAll(/'([^']*)'|`([^`]*)`/g)].flatMap((match) =>
            (match[1] ?? match[2]).replace(/\$\{[^}]*\}/g, ' ').split(/\s+/)
        )
    );
}

describe('class names', () => {
    it('are all prefixed with kilim-, so no global style can hit them', () => {
        const unsafe = files.flatMap((file) =>
            classNames(file)
                // "kilim-" alone is the stem of a built name.
                .filter((name) => name && !name.startsWith('kilim-'))
                .map((name) => `${path.relative(ROOT, file)}: ${name}`)
        );
        expect(files.length).toBeGreaterThan(30);
        expect(unsafe).toEqual([]);
    });
});
