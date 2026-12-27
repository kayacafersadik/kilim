import { createElement } from 'lwc';
import KilimTimeline from 'c/kilimTimeline';

jest.mock('@salesforce/i18n/locale', () => ({ default: 'en-GB' }), { virtual: true });
jest.mock('@salesforce/i18n/timeZone', () => ({ default: 'America/Los_Angeles' }), { virtual: true });

function mount(props) {
    const element = createElement('c-kilim-timeline', { is: KilimTimeline });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
}
const all = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const text = (element, selector) => all(element, selector).map((node) => node.textContent);

describe('c-kilim-timeline', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('shows the empty state without entries', () => {
        const element = mount({ entries: [] });
        const empty = element.shadowRoot.querySelector('c-kilim-empty-state');
        expect(empty.title).toBe('c.Kilim_TimelineEmptyTitle');
        expect(empty.text).toBe('c.Kilim_TimelineEmptyText');
        expect(all(element, 'section')).toHaveLength(0);
    });

    it('groups by the day in the user time zone, newest first, in the user locale', () => {
        const element = mount({
            entries: [
                { id: 'a', date: '2026-03-01T10:00:00Z', title: 'Old', type: 'Call', detail: 'Left a note' },
                // 06:00 UTC is still the day before in Los Angeles.
                { id: 'b', date: '2026-03-05T06:00:00Z', title: 'Late' },
                { id: 'c', date: '2026-03-04T17:00:00Z', title: 'Morning' }
            ]
        });
        expect(text(element, 'h3')).toEqual(['4 Mar 2026', '1 Mar 2026']);
        expect(text(element, '.kilim-title')).toEqual(['Late', 'Morning', 'Old']);
        expect(text(element, 'time')).toEqual(['22:00', '09:00', '02:00']);
        expect(element.shadowRoot.querySelector('c-kilim-badge').label).toBe('Call');
        expect(text(element, 'p')).toEqual(['Left a note']);
    });

    it('keeps a day without a time as it is and puts undated entries last', () => {
        const element = mount({
            oldestFirst: true,
            entries: [
                { title: 'No date' },
                { title: 'Bad date', date: 'soon' },
                { title: 'Second', date: '2026-03-02' },
                { title: 'First', date: '2026-03-01' }
            ]
        });
        expect(text(element, 'h3')).toEqual(['1 Mar 2026', '2 Mar 2026', 'c.Kilim_TimelineNoDate']);
        expect(text(element, '.kilim-title')).toEqual(['First', 'Second', 'No date', 'Bad date']);
        expect(all(element, 'time')).toHaveLength(0);
    });
});
