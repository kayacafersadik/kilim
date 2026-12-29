import { formatDate, formatDateTime } from 'c/kilimFormat';

const SEVERITIES = ['error', 'warning', 'info'];
const FIELD_NAME = /^[A-Za-z]\w*$/;
const PLACEHOLDER = /\{([^{}]*)\}/g;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T.*)?$/;
const ID_SUFFIX = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ012345';

// An 18 character record id: its last three characters tell which of the first fifteen are capitals.
function isRecordId(text) {
    if (!/^[A-Za-z0-9]{18}$/.test(text)) {
        return false;
    }
    const suffix = [0, 5, 10].map((start) =>
        ID_SUFFIX.charAt([...text.slice(start, start + 5)].reduce((bits, char, at) => bits + (/[A-Z]/.test(char) << at), 0))
    );
    return text.slice(15) === suffix.join('');
}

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

// The relationship a lookup field may be reached by: OwnerId is Owner, Parent__c is Parent__r.
function relationshipOf(name) {
    if (/__c$/i.test(name)) {
        return `${name.slice(0, -1)}r`;
    }
    return /.Id$/i.test(name) ? name.slice(0, -2) : undefined;
}

/**
 * The fields the rules of all three properties name, each once, then "Relationship.Name" for every placeholder
 * that may be a lookup. A field that is not a lookup has no such relationship, and the answer leaves it out.
 */
export function fieldNames(texts) {
    const rules = SEVERITIES.flatMap((severity) => parseRules(texts[severity]));
    const related = rules
        .flatMap((rule) => rule.fields.slice(1))
        .map(relationshipOf)
        .filter(Boolean)
        .map((relationship) => `${relationship}.Name`);
    const names = new Map();
    [...rules.flatMap((rule) => rule.fields), ...related].forEach((name) => {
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

// What a placeholder shows. A lookup shows the name of the record it points to, never its id; undefined when that
// record has no name the user can see.
function placeholder(name, get) {
    const field = get(name);
    const relationship = relationshipOf(name);
    if (!relationship || stored(field) === '') {
        return shown(field);
    }
    const related = get(relationship);
    if (!related) {
        // Some lookups have no relationship to ask for, so their name cannot be read.
        return isRecordId(stored(field)) ? undefined : shown(field);
    }
    return related.displayValue ?? related.value?.fields?.Name?.value ?? undefined;
}

/**
 * The rules the record matches, as { variant, message }: errors, then warnings, then info, each in rule order.
 * "fields" is record.data.fields of getRecord. A rule that names a field the answer does not hold is left out,
 * because the user cannot read it or it does not exist.
 */
export function matchRules(texts, fields) {
    const byName = new Map(Object.entries(fields || {}).map(([name, field]) => [name.toLowerCase(), field]));
    const get = (name) => byName.get(name.toLowerCase());
    const fill = (message) => {
        let complete = true;
        const text = message.replace(PLACEHOLDER, (all, name) => {
            const value = placeholder(name.trim(), get);
            complete = complete && value !== undefined;
            return value;
        });
        return complete ? text : undefined;
    };
    return SEVERITIES.flatMap((variant) =>
        parseRules(texts[variant])
            .filter((rule) => rule.fields.every(get) && stored(get(rule.field)) === rule.value)
            .flatMap((rule) => {
                const message = fill(rule.message);
                return message === undefined ? [] : [{ variant, message }];
            })
    );
}
