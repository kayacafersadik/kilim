import { formatDate, formatDateTime } from 'c/kilimFormat';

const SEVERITIES = ['error', 'warning', 'info'];
const FIELD_NAME = /^[A-Za-z]\w*$/;
const PLACEHOLDER = /\{([^{}]*)\}/g;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T.*)?$/;

const placeholdersOf = (message) => [...message.matchAll(PLACEHOLDER)].map((match) => match[1].trim());

/**
 * One rule property, "Field=value: message; ...", as a list of rules. A rule that cannot be read is left out:
 * without "=", ":" or a message, or with a field that is not a plain field API name (no related fields).
 * A value cannot hold : or ; and a message cannot hold ;.
 */
function parseRules(text) {
    return String(text ?? '')
        .split(';')
        .flatMap((rule) => {
            const equals = rule.indexOf('=');
            const colon = rule.indexOf(':', equals + 1);
            if (equals < 0 || colon < 0) {
                return [];
            }
            const field = rule.slice(0, equals).trim();
            const value = rule.slice(equals + 1, colon).trim();
            const message = rule.slice(colon + 1).trim();
            const fields = [field, ...placeholdersOf(message)];
            return message && fields.every((name) => FIELD_NAME.test(name)) ? [{ field, value, message, fields }] : [];
        });
}

/** The fields the rules of all three properties name, each once. */
export function fieldNames(texts) {
    const names = new Map();
    SEVERITIES.flatMap((severity) => parseRules(texts[severity]))
        .flatMap((rule) => rule.fields)
        .forEach((name) => {
            if (!names.has(name.toLowerCase())) {
                names.set(name.toLowerCase(), name);
            }
        });
    return [...names.values()];
}

const stored = (field) => String(field.value ?? '');

// What the user sees for a field: the value Salesforce formatted, else the stored one with ISO dates localised.
function shown(field) {
    if (field.displayValue !== null && field.displayValue !== undefined) {
        return field.displayValue;
    }
    const text = stored(field);
    const date = ISO_DATE.exec(text);
    if (!date) {
        return text;
    }
    return date[1] ? formatDateTime(text) : formatDate(text);
}

/**
 * The rules the record matches, as { variant, message }: errors, then warnings, then info, each in rule order.
 * "fields" is record.data.fields of getRecord. A rule that names a field the answer does not hold is left out,
 * because the user cannot read it or it does not exist.
 */
export function matchRules(texts, fields) {
    const byName = new Map(Object.entries(fields || {}).map(([name, field]) => [name.toLowerCase(), field]));
    const get = (name) => byName.get(name.toLowerCase());
    return SEVERITIES.flatMap((variant) =>
        parseRules(texts[variant])
            .filter((rule) => rule.fields.every(get) && stored(get(rule.field)) === rule.value)
            .map((rule) => ({ variant, message: rule.message.replace(PLACEHOLDER, (all, name) => shown(get(name.trim()))) }))
    );
}
