import { createElement } from 'lwc';
import KilimTabs from 'c/kilimTabs';

const tabs = [
    { value: 'all', label: 'All' },
    { value: 'won', label: 'Won', count: 0 }
];

function mount(props) {
    const element = createElement('c-kilim-tabs', { is: KilimTabs });
    Object.assign(element, { tabs, label: 'View', ...props });
    const select = jest.fn();
    element.addEventListener('select', (event) => select(event.detail));
    document.body.appendChild(element);
    return { element, select, buttons: () => [...element.shadowRoot.querySelectorAll('button')] };
}

describe('c-kilim-tabs', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('names the group and marks the pressed choice, showing a zero count', () => {
        const { element, buttons } = mount({ value: 'won' });
        expect(element.shadowRoot.querySelector('[role="group"]').getAttribute('aria-label')).toBe('View');
        expect(buttons().map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
        expect(buttons()[1].querySelector('.kilim-count').textContent).toBe('0');
        expect(buttons()[0].querySelector('.kilim-count')).toBeNull();
    });

    it('presses the first choice when none is given', () => {
        const { buttons } = mount({});
        expect(buttons()[0].getAttribute('aria-pressed')).toBe('true');
    });

    it('moves the press on a click and says which choice it was', async () => {
        const { buttons, select } = mount({ value: 'all' });
        buttons()[1].click();
        await Promise.resolve();
        expect(select).toHaveBeenCalledWith({ value: 'won' });
        expect(buttons()[1].getAttribute('aria-pressed')).toBe('true');
    });

    it('says nothing when the pressed choice is clicked again', () => {
        const { buttons, select } = mount({ value: 'all' });
        buttons()[0].click();
        expect(select).not.toHaveBeenCalled();
    });
});
