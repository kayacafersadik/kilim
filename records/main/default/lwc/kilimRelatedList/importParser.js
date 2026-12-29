/**
 * Reads pasted or CSV text into the values of new rows. Pure functions: nothing here touches the org or the DOM.
 * Reasons are codes, not sentences; the component has the words for them.
 */

export const MOST_ROWS = 200;

const EMAIL = /^[^\s@,;:()[\]<>"]+@(?:[^\s@,;:()[\]<>"/.]+\.)+[^\s@,;:()[\]<>"/.]{2,}$/;
const YES = ['true', 'yes', '1'];
const NO = ['false', 'no', '0'];
// Binary files and text in another encoding decode to these.
// eslint-disable-next-line no-control-regex
const NOT_TEXT = /[\u0000-\u0008\u000E-\u001F\uFFFD]/;

/** Addresses are the same whatever their case. */
export const sameEmail = (address) => String(address ?? '').trim().toLowerCase();

/** The lines of a delimited text, each a list of values; null when a quoted value never ends. */
function split(text, delimiter) {
    const lines = [];
    let line = [];
    let at = 0;
    const ends = (index) => index >= text.length || text[index] === delimiter || text[index] === '\n';
    while (at <= text.length) {
        let value;
        if (text[at] === '"') {
            let inside = '';
            let next = at + 1;
            while (next < text.length && (text[next] !== '"' || text[next + 1] === '"')) {
                inside += text[next];
                next += text[next] === '"' ? 2 : 1;
            }
            if (next < text.length && ends(next + 1)) {
                value = inside;
                at = next + 1;
            } else if (next >= text.length && delimiter !== '\t') {
                return null;
            }
        }
        if (value === undefined) {
            let next = at;
            while (!ends(next)) {
                next += 1;
            }
            value = text.slice(at, next);
            at = next;
        }
        line.push(value.trim());
        if (text[at] !== delimiter) {
            lines.push(line);
            line = [];
        }
        at += 1;
    }
    return lines;
}

/**
 * The delimiter of the heading line: a tab if it has one, else the more frequent of comma and semicolon. A heading
 * line with none of them is one column, and null keeps its values whole.
 */
function delimiterOf(text) {
    const counts = { '\t': 0, ',': 0, ';': 0 };
    let quoted = false;
    // Empty lines before the headings say nothing about the delimiter.
    for (const char of text.replace(/^\s*\n/, '')) {
        if (char === '"') {
            quoted = !quoted;
        } else if (!quoted && char === '\n') {
            break;
        } else if (!quoted && Object.hasOwn(counts, char)) {
            counts[char] += 1;
        }
    }
    if (counts['\t']) {
        return '\t';
    }
    if (!counts[';'] && !counts[',']) {
        return null;
    }
    return counts[';'] > counts[','] ? ';' : ',';
}

/**
 * "extra" is the number of the first row that has a value beyond the last heading; such a row is probably shifted.
 *
 * @returns {{headings: string[], lines: string[][], extra?: number}|{error: 'noRows'|'unreadable'}}
 */
export function readTable(raw) {
    const text = String(raw ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    if (NOT_TEXT.test(text)) {
        return { error: 'unreadable' };
    }
    const all = split(text, delimiterOf(text));
    if (!all) {
        return { error: 'unreadable' };
    }
    const [headings, ...lines] = all.filter((line) => line.some(Boolean));
    if (!lines.length) {
        return { error: 'noRows' };
    }
    const extra = lines.findIndex((line) => line.slice(headings.length).some(Boolean)) + 1;
    return {
        headings,
        lines: lines.map((line) => headings.map((unused, index) => line[index] ?? '')),
        extra: extra || undefined
    };
}

/**
 * One name for each pasted column to choose it by: a repeated heading is numbered, and a column without a heading
 * is named by its position. A column with neither a heading nor a value has no name.
 */
export function columnNames(headings, lines, unnamed) {
    const taken = new Set();
    return headings.map((heading, index) => {
        const base = heading || (lines.some((line) => line[index]) ? unnamed.replace('{0}', () => index + 1) : '');
        let name = base;
        for (let count = 2; name && taken.has(name); count += 1) {
            name = `${base} (${count})`;
        }
        taken.add(name);
        return name;
    });
}

/** A lookup needs a record id, which a spreadsheet does not have. */
export const fillable = (column) => Boolean(column.createable) && column.type !== 'reference';

/** @returns {{[field: string]: number}} which heading feeds each field, by label or API name */
export function matchColumns(headings, columns, locale) {
    const forms = (name) => [String(name).toLowerCase(), String(name).toLocaleLowerCase(locale)];
    const names = headings.map(forms);
    const feeds = {};
    const used = new Set();
    columns.filter(fillable).forEach((column) => {
        const wanted = [...forms(column.label), ...forms(column.key)];
        const index = names.findIndex((name, at) => !used.has(at) && name.some((form) => wanted.includes(form)));
        if (index >= 0) {
            feeds[column.key] = index;
            used.add(index);
        }
    });
    return feeds;
}

function dateOf(year, month, day) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const date = new Date(`${iso}T00:00:00Z`);
    // An impossible day rolls over into the next month.
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : undefined;
}

/** YYYY-MM-DD, or the order and separators the locale writes a date in. */
function readDate(text, locale) {
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
        return dateOf(iso[1], iso[2], iso[3]);
    }
    const parts = new Intl.DateTimeFormat(locale, {
        calendar: 'gregory',
        numberingSystem: 'latn',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        timeZone: 'UTC'
    }).formatToParts(new Date(Date.UTC(2000, 10, 22)));
    const order = parts.filter((part) => ['year', 'month', 'day'].includes(part.type)).map((part) => part.type);
    const bare = (literal) => literal.value.replace(/[\s\u200E\u200F]/g, '');
    const literals = parts.filter((part) => part.type === 'literal');
    const separator = literals.length ? bare(literals[0]) : '';
    // Some locales end a date with a dot or a word ("2026. 3. 5.", "5.03.2026 г."); it may be left out.
    const last = parts.at(-1);
    const tail = last.type === 'literal' ? bare(last) : '';
    const body = tail && text.endsWith(tail) ? text.slice(0, -tail.length) : text;
    const values = separator ? body.split(separator).map((value) => value.trim()) : [];
    if (values.length !== order.length || !values.every((value, index) => (order[index] === 'year' ? /^\d{4}$/ : /^\d{1,2}$/).test(value))) {
        return undefined;
    }
    const by = Object.fromEntries(order.map((type, index) => [type, values[index]]));
    return dateOf(by.year, by.month, by.day);
}

/** Spaces and apostrophes come in several shapes. */
const plain = (text) => text.replace(/\s/g, ' ').replace(/\u2019/g, "'").replace(/\u2212/g, '-');

/** A number as the locale writes it, as dot-decimal text. */
function readNumber(text, locale) {
    const format = new Intl.NumberFormat(locale, { numberingSystem: 'latn', useGrouping: true, maximumFractionDigits: 0 });
    const group = plain(format.formatToParts(1234567).find((part) => part.type === 'group')?.value || '');
    const decimal = new Intl.NumberFormat(locale, { numberingSystem: 'latn' }).formatToParts(1.5).find((part) => part.type === 'decimal').value;
    const [whole, fraction, more] = plain(text).replace(/^\+/, '').split(decimal);
    const sign = whole.startsWith('-') ? '-' : '';
    const written = whole.slice(sign.length);
    const digits = group ? written.split(group).join('') : written;
    if (more !== undefined || !/^\d+$/.test(digits) || (fraction !== undefined && !/^\d+$/.test(fraction))) {
        return undefined;
    }
    // Grouped digits must be grouped as the locale does it, or "1,5" would be read as fifteen.
    if (written !== digits && plain(format.format(BigInt(digits))) !== written) {
        return undefined;
    }
    return `${sign}${digits}${fraction === undefined ? '' : `.${fraction}`}`;
}

/** An address the list accepts, typed or offered. */
const isEmail = (text) => EMAIL.test(text) && !text.includes('..');

/** Whether a space follows what already reads as an address: what comes after is other words, not the rest of it. */
function wordsAfterAddress(text) {
    const parts = text.trim().split(/\s+/);
    return parts.some((part, at) => at > 0 && !part.startsWith('.') && EMAIL.test(parts.slice(0, at).join('').replace(/\.+$/, '')));
}

/** The address that was probably meant, when a usual typing slip is all that is wrong. */
function correctedEmail(text) {
    const spaced = text.replace(/\(at\)|\[at\]/gi, '@').replace(/,/g, '.');
    if (wordsAfterAddress(spaced)) {
        return undefined;
    }
    // Two addresses keep their two @ and get no offer. The offer shows the whole address before it is taken.
    const fixed = spaced.replace(/\s/g, '');
    return fixed !== text && isEmail(fixed) ? fixed : undefined;
}

/**
 * The value of one cell of a new row. An empty text gives no value. A text that cannot be read for the column
 * stays as typed, with the reason.
 *
 * @returns {{value: *, reason?: 'email'|'number'|'date'|'checkbox'|'picklist', suggestion?: string}}
 */
export function readValue(column, text, locale) {
    const typed = String(text ?? '').trim();
    if (!typed) {
        return { value: undefined };
    }
    const unread = (reason) => ({ value: typed, reason });
    if (column.email) {
        if (isEmail(typed)) {
            return { value: typed };
        }
        const suggestion = correctedEmail(typed);
        return suggestion ? { ...unread('email'), suggestion } : unread('email');
    }
    const lower = typed.toLowerCase();
    if (column.type === 'checkbox') {
        return YES.includes(lower) || NO.includes(lower) ? { value: YES.includes(lower) } : unread('checkbox');
    }
    if (column.type === 'picklist') {
        const options = column.options || [];
        const option =
            options.find((item) => item.value === typed) ||
            options.find((item) => [item.value, item.label].some((name) => String(name).toLocaleLowerCase(locale) === typed.toLocaleLowerCase(locale)));
        return option ? { value: option.value } : unread('picklist');
    }
    if (column.type === 'date' || column.type === 'number') {
        const value = column.type === 'date' ? readDate(typed, locale) : readNumber(typed, locale);
        return value === undefined ? unread(column.type) : { value };
    }
    return { value: typed };
}

/** The values of one new row, and what could not be read in it, by field. */
export function buildRow(line, columns, feeds, locale) {
    const values = {};
    const issues = {};
    columns
        .filter((column) => Object.hasOwn(feeds, column.key))
        .forEach((column) => {
            const { value, reason, suggestion } = readValue(column, line[feeds[column.key]], locale);
            if (value !== undefined) {
                values[column.key] = value;
            }
            if (reason) {
                issues[column.key] = suggestion ? { reason, suggestion } : { reason };
            }
        });
    return { values, issues };
}

/**
 * Everything a paste or a file needs before rows are made of it. On an error nothing is to be added.
 *
 * @returns {{headings, lines, feeds}|{error: 'noRows'|'unreadable'|'noMatch'|'tooMany'|'extraValues', row?: number}}
 */
export function importText(text, { columns, locale, pending }) {
    const table = readTable(text);
    if (table.error) {
        return table;
    }
    if (table.lines.length + pending > MOST_ROWS) {
        return { error: 'tooMany' };
    }
    const feeds = matchColumns(table.headings, columns, locale);
    if (!Object.keys(feeds).length) {
        return { error: 'noMatch' };
    }
    return table.extra ? { error: 'extraValues', row: table.extra } : { ...table, feeds };
}
