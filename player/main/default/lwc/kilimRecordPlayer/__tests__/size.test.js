// Both record page components offer the same three heights.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../../../../../..');

it.each(['shelf/main/default/lwc/kilimShelf/kilimShelf.js-meta.xml', 'player/main/default/lwc/kilimRecordPlayer/kilimRecordPlayer.js-meta.xml'])(
    'offers short, standard and tall in %s',
    (file) => {
        expect(fs.readFileSync(path.join(root, file), 'utf8')).toMatch(/<property name="size" type="String" datasource="short,standard,tall" default="standard"/);
    }
);
