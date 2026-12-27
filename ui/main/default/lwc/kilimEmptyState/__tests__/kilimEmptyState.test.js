import { createElement } from 'lwc';
import KilimEmptyState from 'c/kilimEmptyState';

function mount(props) {
    const element = createElement('c-kilim-empty-state', { is: KilimEmptyState });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
}
const find = (element, selector) => element.shadowRoot.querySelector(selector);

describe('c-kilim-empty-state', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('shows the title and text, and no button without an action', () => {
        const element = mount({ title: 'No invoices', text: 'New invoices appear here.' });
        expect(find(element, 'h2').textContent).toBe('No invoices');
        expect(find(element, 'p').textContent).toBe('New invoices appear here.');
        expect(find(element, 'lightning-button')).toBeNull();
    });

    it('fires action from its button', () => {
        const element = mount({ title: 'No invoices', actionLabel: 'New invoice' });
        const handler = jest.fn();
        element.addEventListener('action', handler);
        const button = find(element, 'lightning-button');
        expect(button.label).toBe('New invoice');
        button.dispatchEvent(new CustomEvent('click'));
        expect(handler).toHaveBeenCalledTimes(1);
    });
});
