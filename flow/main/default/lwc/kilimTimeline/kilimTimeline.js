import { LightningElement, api } from 'lwc';
import { readDate } from 'c/kilimFlowDates';
import labelEmptyTitle from '@salesforce/label/c.Kilim_TimelineEmptyTitle';
import labelEmptyText from '@salesforce/label/c.Kilim_TimelineEmptyText';
import labelNoDate from '@salesforce/label/c.Kilim_TimelineNoDate';

/** Activity entries grouped by day, newest first. Entries without a readable date come last. */
export default class KilimTimeline extends LightningElement {
    /** [{ id, date, type, title, detail }] */
    @api entries = [];
    @api oldestFirst = false;
    @api emptyTitle = labelEmptyTitle;
    @api emptyText = labelEmptyText;

    get isEmpty() {
        return !this.entries || this.entries.length === 0;
    }

    get days() {
        const direction = this.oldestFirst ? 1 : -1;
        const rows = (this.entries || []).map((entry, index) => ({
            ...entry,
            key: entry.id || `entry-${index}`,
            when: readDate(entry.date)
        }));
        rows.sort((a, b) => {
            if (!a.when || !b.when) {
                return Number(!a.when) - Number(!b.when);
            }
            // By day first: a day without a time has no comparable instant.
            const byDay = a.when.dayKey.localeCompare(b.when.dayKey);
            return direction * (byDay || a.when.stamp - b.when.stamp);
        });
        const days = [];
        rows.forEach((row) => {
            const key = row.when ? row.when.dayKey : 'none';
            let group = days[days.length - 1];
            if (!group || group.key !== key) {
                group = { key, heading: row.when ? row.when.day : labelNoDate, entries: [] };
                days.push(group);
            }
            group.entries.push({ ...row, time: row.when && row.when.time, iso: row.when && row.when.iso });
        });
        return days;
    }
}
