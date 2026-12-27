import LOCALE from '@salesforce/i18n/locale';
import TIME_ZONE from '@salesforce/i18n/timeZone';

// A date without a time is a calendar day: no time zone may move it.
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Reads an ISO date, ISO date and time, epoch milliseconds or Date in the user's locale and time zone.
 * Returns undefined for a missing or unreadable value.
 */
export function readDate(value) {
    if (value === undefined || value === null || value === '') {
        return undefined;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return undefined;
    }
    const dayOnly = DAY_ONLY.test(value);
    const timeZone = dayOnly ? 'UTC' : TIME_ZONE;
    const format = (options) => new Intl.DateTimeFormat(LOCALE, { timeZone, ...options }).format(date);
    const parts = {};
    new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
        .formatToParts(date)
        .forEach((part) => {
            parts[part.type] = part.value;
        });
    return {
        stamp: date.getTime(),
        iso: dayOnly ? value : date.toISOString(),
        dayKey: `${parts.year}-${parts.month}-${parts.day}`,
        day: format({ dateStyle: 'medium' }),
        time: dayOnly ? '' : format({ timeStyle: 'short' }),
        full: format(dayOnly ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' })
    };
}
