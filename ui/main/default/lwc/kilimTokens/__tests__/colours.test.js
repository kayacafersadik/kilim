// The colours are fixed per theme, so readability is checked here instead of by eye.
const fs = require('fs');
const path = require('path');

const read = (file) => fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8');
const tokens = read('kilimTokens/kilimTokens.css');
const themes = read('kilimThemes/kilimThemes.css');
const TONES = ['indigo', 'teal', 'plum', 'walnut', 'green', 'madder', 'saffron', 'stone'];

/** The default hex of a token: the last colour of its declaration. */
const fallback = (name) => new RegExp(`--kilim-${name}: [^;]*?(#[0-9a-f]{6})\\)*;`).exec(tokens)?.[1];
const theme = (name) => {
    const block = new RegExp(`\\.kilim-theme-${name} \\{([^}]*)\\}`).exec(themes)[1];
    return (token) => new RegExp(`--kilim-theme-${token}: (#[0-9a-f]{6});`).exec(block)?.[1];
};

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
    it.each(TONES)('%s ink reads on its soft ground', (name) => {
        expect(contrast(fallback(`${name}-ink`), fallback(`${name}-soft`))).toBeGreaterThanOrEqual(4.5);
    });
});

describe.each(['ledger', 'night', 'studio'])('theme %s', (name) => {
    const colour = theme(name);

    it.each(TONES)('%s ink reads on its soft ground', (tone) => {
        expect(contrast(colour(`${tone}-ink`), colour(`${tone}-soft`))).toBeGreaterThanOrEqual(4.5);
    });

    it.each([
        ['text', 'surface'],
        ['text-weak', 'surface'],
        ['text-weak', 'sunk'],
        ['on-accent', 'accent']
    ])('%s reads on %s', (ink, ground) => {
        expect(contrast(colour(ink), colour(ground))).toBeGreaterThanOrEqual(4.5);
    });

    // A neutral lightning-button reads its own hooks; without them it stays white under light text.
    it('colours the neutral button with the theme surface and text', () => {
        const block = new RegExp(`\\.kilim-theme-${name} \\{([^}]*)\\}`).exec(themes)[1];
        const hook = (suffix) => new RegExp(`--slds-c-button-neutral-${suffix}: (#[0-9a-f]{6});`).exec(block)?.[1];
        expect(hook('color-background')).toBe(colour('surface'));
        expect(hook('color-border')).toBe(colour('border'));
        expect(hook('text-color')).toBe(colour('text'));
        expect(hook('text-color-hover')).toBe(colour('text'));
        expect(hook('color-background-hover')).toBe(colour('surface-hover'));
    });

    it('keeps a disabled button on the theme ground', () => {
        const block = new RegExp(`\\.kilim-theme-${name} \\{([^}]*)\\}`).exec(themes)[1];
        expect(block).toContain(`--slds-g-color-disabled-container-1: ${colour('sunk')};`);
        expect(block).toContain(`--slds-g-color-on-disabled-1: ${colour('text-weak')};`);
    });

    it('sets every token the default scale can be overridden with', () => {
        TONES.forEach((tone) =>
            ['soft', 'ink', 'strong'].forEach((part) => {
                expect(colour(`${tone}-${part}`)).toBeDefined();
                expect(tokens).toContain(`var(--kilim-theme-${tone}-${part}, `);
            })
        );
    });
});
