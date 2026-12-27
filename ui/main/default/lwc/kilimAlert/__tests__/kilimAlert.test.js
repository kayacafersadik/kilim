import { createElement } from 'lwc';
import KilimAlert from 'c/kilimAlert';

function mount(props) {
    const element = createElement('c-kilim-alert', { is: KilimAlert });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);

describe('c-kilim-alert', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('is information by default, announced politely, with no buttons', () => {
        const element = mount({ title: 'Quote in review', text: 'You will be told.' });
        const alert = find(element, '.kilim-alert');
        expect(alert.getAttribute('role')).toBe('status');
        expect(alert.classList).toContain('kilim-tone-indigo');
        expect(find(element, 'strong').textContent).toBe('Quote in review');
        expect(find(element, 'p').textContent).toBe('You will be told.');
        expect(find(element, 'button')).toBeNull();
    });

    it.each([
        ['info', 'indigo', 'c.Kilim_Info'],
        ['success', 'green', 'c.Kilim_Success'],
        ['warning', 'saffron', 'c.Kilim_Warning'],
        ['error', 'madder', 'c.Kilim_Error']
    ])('says %s without colour', (variant, tone, name) => {
        const element = mount({ title: 'Invoice', variant });
        expect(find(element, '.kilim-alert').classList).toContain(`kilim-tone-${tone}`);
        expect(find(element, 'path').getAttribute('d')).toBeTruthy();
        expect(find(element, '.kilim-sr-only').textContent).toContain(name);
    });

    it('interrupts for an error only', () => {
        const element = mount({ title: 'Not sent', variant: 'error' });
        expect(find(element, '.kilim-alert').getAttribute('role')).toBe('alert');
    });

    it('treats an unknown variant as information', () => {
        const element = mount({ title: 'Odd', variant: 'purple' });
        expect(find(element, '.kilim-alert').classList).toContain('kilim-tone-indigo');
    });

    it('fires action and dismiss from its buttons', () => {
        const element = mount({ title: 'Overdue', actionLabel: 'View', dismissible: true });
        const action = jest.fn();
        const dismiss = jest.fn();
        element.addEventListener('action', action);
        element.addEventListener('dismiss', dismiss);
        const [first, second] = element.shadowRoot.querySelectorAll('button');
        expect(first.textContent).toBe('View');
        expect(second.textContent).toBe('c.Kilim_Dismiss');
        first.click();
        second.click();
        expect(action).toHaveBeenCalledTimes(1);
        expect(dismiss).toHaveBeenCalledTimes(1);
    });
});
