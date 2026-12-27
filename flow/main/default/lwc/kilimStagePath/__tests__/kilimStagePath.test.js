import { createElement } from 'lwc';
import KilimStagePath from 'c/kilimStagePath';

const STAGES = [
    { value: 'new', label: 'New' },
    { value: 'quote', label: 'Quote' },
    { value: 'closed', label: 'Closed' }
];

function mount(props) {
    const element = createElement('c-kilim-stage-path', { is: KilimStagePath });
    Object.assign(element, { stages: STAGES, ...props });
    document.body.appendChild(element);
    return element;
}
const all = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const states = (element) => all(element, 'li').map((li) => li.className.replace('kilim-stage kilim-', ''));

describe('c-kilim-stage-path', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('marks done, current and upcoming stages in words and marks', () => {
        const element = mount({ current: 'quote' });
        expect(states(element)).toEqual(['done', 'current', 'upcoming']);
        expect(all(element, '.kilim-mark').map((m) => m.textContent)).toEqual(['✓', '●', '○']);
        expect(all(element, '.kilim-sr-only').map((s) => s.textContent)).toEqual([
            ', c.Kilim_StageDone',
            ', c.Kilim_StageCurrent',
            ', c.Kilim_StageUpcoming'
        ]);
        expect(all(element, '[aria-current="step"]')).toHaveLength(1);
        expect(all(element, 'button')).toHaveLength(0);
    });

    it('shows nothing as done when the current stage is unknown', () => {
        const element = mount({ current: 'nope' });
        expect(states(element)).toEqual(['upcoming', 'upcoming', 'upcoming']);
        expect(all(element, '[aria-current]')).toHaveLength(0);
    });

    it('shows where it was lost, in words', () => {
        const element = mount({ current: 'quote', outcome: 'lost' });
        expect(states(element)).toEqual(['done', 'lost', 'upcoming']);
        expect(all(element, '.kilim-state').map((s) => s.textContent)).toEqual(['c.Kilim_StageLost']);
    });

    it('ends on the last stage when won without a current stage', () => {
        const element = mount({ outcome: 'won' });
        expect(states(element)).toEqual(['done', 'done', 'won']);
        expect(all(element, '.kilim-state')[0].textContent).toBe('c.Kilim_StageWon');
    });

    it('fires select with the stage value from a native button', () => {
        const element = mount({ current: 'quote', selectable: true });
        const handler = jest.fn();
        element.addEventListener('select', handler);
        const buttons = all(element, 'button');
        expect(buttons.map((b) => b.getAttribute('type'))).toEqual(['button', 'button', 'button']);
        buttons[2].click();
        expect(handler.mock.calls[0][0].detail).toEqual({ value: 'closed' });
    });


    it('still says lost or won when the stage it ended on is unknown', () => {
        const element = mount({ current: 'nope', outcome: 'lost', selectable: true });
        expect(element.shadowRoot.querySelector('.kilim-ended').textContent).toContain('c.Kilim_StageLost');
        expect(all(element, 'button')).toHaveLength(3);
        expect(mount({ current: 'quote', outcome: 'lost' }).shadowRoot.querySelector('.kilim-ended')).toBeNull();
    });
});
