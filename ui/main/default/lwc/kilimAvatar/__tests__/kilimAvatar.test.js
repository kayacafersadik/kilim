import { createElement } from 'lwc';
import KilimAvatar from 'c/kilimAvatar';

function mount(props) {
    const element = createElement('c-kilim-avatar', { is: KilimAvatar });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element.shadowRoot.querySelector('.kilim-avatar');
}

describe('c-kilim-avatar', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('shows up to two initials as decoration', () => {
        const mark = mount({ name: 'slate lobby rugs', tone: 'teal' });
        expect(mark.textContent).toBe('SL');
        expect(mark.getAttribute('aria-hidden')).toBe('true');
        expect(mark.classList).toContain('kilim-tone-teal');
    });

    it('is stone and empty without a name', () => {
        const mark = mount({});
        expect(mark.textContent).toBe('');
        expect(mark.classList).toContain('kilim-tone-stone');
    });
});
