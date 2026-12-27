import { createElement } from 'lwc';
import KilimBadge from 'c/kilimBadge';

function mount(props) {
    const element = createElement('c-kilim-badge', { is: KilimBadge });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);

describe('c-kilim-badge', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('is neutral by default, with the text only', () => {
        const element = mount({ label: 'Draft' });
        expect(find(element, '.badge').classList).toContain('neutral');
        expect(find(element, '.text').textContent).toBe('Draft');
        expect(find(element, '.mark')).toBeNull();
        expect(find(element, '.kilim-sr-only')).toBeNull();
    });

    it.each([
        ['info', 'c.Kilim_Info'],
        ['success', 'c.Kilim_Success'],
        ['warning', 'c.Kilim_Warning'],
        ['error', 'c.Kilim_Error']
    ])('says %s without colour', (variant, name) => {
        const element = mount({ label: 'Invoice', variant });
        expect(find(element, '.badge').classList).toContain(variant);
        expect(find(element, '.mark').getAttribute('aria-hidden')).toBe('true');
        expect(find(element, '.mark').textContent).not.toBe('');
        expect(find(element, '.kilim-sr-only').textContent).toContain(name);
    });

    it('treats an unknown variant as neutral', () => {
        const element = mount({ label: 'Odd', variant: 'purple' });
        expect(find(element, '.badge').classList).toContain('neutral');
        expect(find(element, '.mark')).toBeNull();
    });
});
