import { createElement } from 'lwc';
import KilimQueue from 'c/kilimQueue';

const items = [
    { id: 'q1', title: 'Discount approval', subtitle: 'Cedar hall', tone: 'walnut', actionLabel: 'Approve', primary: true },
    { id: 'q2', title: 'Offer draft', tone: 'plum', actionLabel: 'Open' },
    { id: 'q3', title: 'Just a note' }
];

function mount(props) {
    const element = createElement('c-kilim-queue', { is: KilimQueue });
    Object.assign(element, props);
    const action = jest.fn();
    element.addEventListener('action', (event) => action(event.detail));
    document.body.appendChild(element);
    const all = (selector) => [...element.shadowRoot.querySelectorAll(selector)];
    return { element, action, all };
}

describe('c-kilim-queue', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('lists what is waiting, with a button only where there is an action', () => {
        const { all } = mount({ items });
        expect(all('li').length).toBe(3);
        expect(all('.kilim-title').map((node) => node.textContent)).toEqual(['Discount approval', 'Offer draft', 'Just a note']);
        expect(all('.kilim-subtitle').length).toBe(1);
        expect(all('button').map((button) => button.textContent)).toEqual(['Approve', 'Open']);
        expect(all('button')[0].classList).toContain('kilim-primary');
    });

    it('names each button with its item and fires action with the id', () => {
        const { all, action } = mount({ items });
        expect(all('button')[1].getAttribute('aria-label')).toBe('Open: Offer draft');
        all('button')[1].click();
        expect(action).toHaveBeenCalledWith({ id: 'q2' });
    });

    it('says so when nothing is waiting', () => {
        const { all } = mount({ items: [], emptyText: 'All done' });
        expect(all('li').length).toBe(0);
        expect(all('.kilim-none')[0].textContent).toBe('All done');
    });
});
