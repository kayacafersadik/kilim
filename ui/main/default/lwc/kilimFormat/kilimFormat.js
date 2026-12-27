import LOCALE from '@salesforce/i18n/locale';
import TIME_ZONE from '@salesforce/i18n/timeZone';
import labelInfo from '@salesforce/label/c.Kilim_Info';
import labelSuccess from '@salesforce/label/c.Kilim_Success';
import labelWarning from '@salesforce/label/c.Kilim_Warning';
import labelError from '@salesforce/label/c.Kilim_Error';

// A date without a time is a calendar day: a time zone must not move it.
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_SCHEMES = ['http', 'https', 'mailto', 'tel'];

/** Milliseconds of an ISO date or date and time, epoch milliseconds or Date; NaN when unreadable. */
export function toTime(value) {
    return typeof value === 'number' || value instanceof Date ? new Date(value).getTime() : Date.parse(value);
}

/** A date in the user's locale; what cannot be read is shown as it is. */
export function formatDate(value) {
    const time = toTime(value);
    if (Number.isNaN(time)) {
        return String(value);
    }
    const timeZone = DAY_ONLY.test(value) ? 'UTC' : TIME_ZONE;
    return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeZone }).format(time);
}

/** A date and time in the user's locale and time zone; what cannot be read is shown as it is. */
export function formatDateTime(value) {
    const time = toTime(value);
    if (Number.isNaN(time)) {
        return String(value);
    }
    return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short', timeZone: TIME_ZONE }).format(time);
}

/** A number in the user's locale; a very small one keeps its digits instead of becoming 0. */
export function formatNumber(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) {
        return String(value);
    }
    const options = number !== 0 && Math.abs(number) < 1 ? { maximumSignificantDigits: 3 } : {};
    return new Intl.NumberFormat(LOCALE, options).format(number);
}

/** The address when it is relative or http, https, mailto or tel; otherwise undefined. */
export function safeHref(href) {
    if (!href) {
        return undefined;
    }
    // Browsers ignore spaces and control characters inside a scheme.
    // eslint-disable-next-line no-control-regex
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(String(href).replace(/[\u0000-\u0020]/g, ''));
    return !scheme || SAFE_SCHEMES.includes(scheme[1].toLowerCase()) ? href : undefined;
}

const TONES = ['indigo', 'teal', 'plum', 'walnut', 'green', 'madder', 'saffron', 'stone'];
const VARIANT_TONES = { neutral: 'stone', info: 'indigo', success: 'green', warning: 'saffron', error: 'madder' };

/** The tone for a status variant or a tone name; anything else is stone. */
export function toneOf(name) {
    return TONES.includes(name) ? name : VARIANT_TONES[name] || 'stone';
}

/** Up to two letters from a name. */
export function initialsOf(name) {
    return String(name || '')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => Array.from(word)[0].toLocaleUpperCase())
        .join('');
}

// Each status has its own icon, so it does not depend on colour. Neutral has none.
const STATUS = {
    info: { icon: 'M12 3a9 9 0 1 0 .01 0zM12 11v6M12 7.5v.01', name: labelInfo },
    success: { icon: 'M5 12l5 5 9-10', name: labelSuccess },
    warning: { icon: 'M12 4l9 16H3zM12 10v4M12 17v.01', name: labelWarning },
    error: { icon: 'M6 6l12 12M18 6L6 18', name: labelError }
};

/** The icon path and spoken name of a status variant; undefined for anything else. */
export function statusOf(variant) {
    return STATUS[variant];
}
