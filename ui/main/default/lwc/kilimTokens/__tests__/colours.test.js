// The scale is fixed, so its readability can be checked here instead of by eye.
const fs = require('fs');
const path = require('path');

const css = fs.readFileSync(path.resolve(__dirname, '../kilimTokens.css'), 'utf8');
const colour = (name) => new RegExp(`--kilim-${name}: (#[0-9a-f]{6});`).exec(css)[1];
const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => {
        const c = parseInt(hex.slice(at, at + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
};

describe('colour scale', () => {
    it.each(['indigo', 'teal', 'plum', 'walnut', 'green', 'madder', 'saffron', 'stone'])('%s ink reads on its soft ground', (name) => {
        expect(contrast(colour(`${name}-ink`), colour(`${name}-soft`))).toBeGreaterThanOrEqual(4.5);
    });
});
