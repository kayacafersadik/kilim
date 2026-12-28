const TONES = ['indigo', 'teal', 'plum', 'walnut', 'green', 'madder', 'saffron', 'stone'];

/**
 * The tones of the colour rules property, as { fieldKey: { value: tone } }.
 * "Field: value=tone, value=tone; Field2: ..." A rule or pair that cannot be read, or names a field that is not
 * in "keys" or a tone that Kilim does not have, is left out. A value is the stored value and cannot hold , ; or =.
 */
export function parseColourRules(text, keys) {
    const rules = new Map();
    String(text ?? '')
        .split(';')
        .forEach((rule) => {
            const colon = rule.indexOf(':');
            const field = rule.slice(0, Math.max(colon, 0)).trim().toLowerCase();
            const key = keys.find((name) => name.toLowerCase() === field);
            if (!key) {
                return;
            }
            rule.slice(colon + 1)
                .split(',')
                .forEach((pair) => {
                    const [value, tone, ...more] = pair.split('=').map((part) => part.trim());
                    const name = tone?.toLowerCase();
                    if (value && !more.length && TONES.includes(name)) {
                        rules.set(key, [...(rules.get(key) || []), [value, name]]);
                    }
                });
        });
    return Object.fromEntries([...rules].map(([key, pairs]) => [key, Object.fromEntries(pairs)]));
}
