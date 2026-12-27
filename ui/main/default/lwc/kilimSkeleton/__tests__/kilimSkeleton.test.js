import { createElement } from 'lwc';
import KilimSkeleton from 'c/kilimSkeleton';

function mount(props = {}) {
    const element = createElement('c-kilim-skeleton', { is: KilimSkeleton });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
}
const bars = (element) => element.shadowRoot.querySelectorAll('.kilim-bar');

describe('c-kilim-skeleton', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('draws three hidden bars and says that it is loading', () => {
        const element = mount();
        expect(bars(element)).toHaveLength(3);
        expect(element.shadowRoot.querySelector('.kilim-skeleton').getAttribute('role')).toBe('status');
        expect(element.shadowRoot.querySelector('.kilim-sr-only').textContent).toBe('c.Kilim_Loading');
        expect(bars(element)[0].getAttribute('aria-hidden')).toBe('true');
    });

    it('takes a number of lines as text or number, within 1 to 12', () => {
        expect(bars(mount({ lines: '5' }))).toHaveLength(5);
        expect(bars(mount({ lines: 40 }))).toHaveLength(12);
        expect(bars(mount({ lines: 0 }))).toHaveLength(1);
        expect(bars(mount({ lines: 'many' }))).toHaveLength(3);
    });

    it('takes its own words', () => {
        const element = mount({ label: 'Loading deals' });
        expect(element.shadowRoot.querySelector('.kilim-sr-only').textContent).toBe('Loading deals');
    });
});
