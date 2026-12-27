import { createElement } from 'lwc';
import KilimApprovalSteps from 'c/kilimApprovalSteps';

jest.mock('@salesforce/i18n/locale', () => ({ default: 'en-GB' }), { virtual: true });
jest.mock('@salesforce/i18n/timeZone', () => ({ default: 'UTC' }), { virtual: true });

function mount(props) {
    const element = createElement('c-kilim-approval-steps', { is: KilimApprovalSteps });
    Object.assign(element, props);
    document.body.appendChild(element);
    return element;
}
const all = (element, selector) => [...element.shadowRoot.querySelectorAll(selector)];
const approvers = (...statuses) => statuses.map((status, i) => ({ id: `s${i}`, name: `Person ${i}`, status }));

describe('c-kilim-approval-steps', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('shows the empty state without approvers', () => {
        const element = mount({ approvers: [] });
        expect(element.shadowRoot.querySelector('c-kilim-empty-state').title).toBe('c.Kilim_ApprovalEmptyTitle');
        expect(all(element, 'ol')).toHaveLength(0);
    });

    it('lists approvers in order with status in words, comment and time', () => {
        const list = approvers('approved', 'rejected', 'skipped', 'unknown');
        list[0].comment = 'Looks fine';
        list[0].date = '2026-03-04T09:05:00Z';
        const element = mount({ approvers: list });
        expect(all(element, '.kilim-name').map((n) => n.textContent)).toEqual(['Person 0', 'Person 1', 'Person 2', 'Person 3']);
        expect(all(element, 'c-kilim-badge').map((b) => [b.label, b.variant])).toEqual([
            ['c.Kilim_ApprovalApproved', 'success'],
            ['c.Kilim_ApprovalRejected', 'error'],
            ['c.Kilim_ApprovalSkipped', 'neutral'],
            ['unknown', 'neutral']
        ]);
        expect(all(element, 'p').map((p) => p.textContent)).toEqual(['Looks fine']);
        expect(all(element, 'time').map((t) => t.textContent)).toEqual(['4 Mar 2026, 09:05']);
        expect(all(element, 'lightning-button')).toHaveLength(0);
    });

    it('has buttons on the first pending step only, which fire approve and reject', () => {
        const element = mount({ approvers: approvers('approved', 'pending', 'pending'), actionable: true });
        const approve = jest.fn();
        const reject = jest.fn();
        element.addEventListener('approve', approve);
        element.addEventListener('reject', reject);
        const buttons = all(element, 'lightning-button');
        expect(buttons.map((b) => b.label)).toEqual(['c.Kilim_ApprovalApprove', 'c.Kilim_ApprovalReject']);
        buttons[0].click();
        buttons[1].click();
        expect(approve.mock.calls[0][0].detail).toEqual({ id: 's1' });
        expect(reject.mock.calls[0][0].detail).toEqual({ id: 's1' });
    });

    it('has no buttons after a rejection', () => {
        const element = mount({ approvers: approvers('rejected', 'pending'), actionable: true });
        expect(all(element, 'lightning-button')).toHaveLength(0);
    });


    it('reads a status in any letter case', () => {
        const element = mount({ approvers: approvers('Approved', 'REJECTED', 'Pending'), actionable: true });
        expect(all(element, 'c-kilim-badge').map((b) => b.variant)).toEqual(['success', 'error', 'info']);
        expect(all(element, 'lightning-button')).toHaveLength(0);
    });

    it('gives an unknown status no buttons and ends the chain at it', () => {
        const element = mount({ approvers: approvers('Recalled', 'pending'), actionable: true });
        expect(all(element, 'lightning-button')).toHaveLength(0);
        expect(all(element, 'c-kilim-badge')[0].label).toBe('Recalled');
    });

    it('moves focus to the decided step when its buttons go away', async () => {
        const element = mount({ approvers: approvers('pending', 'pending'), actionable: true });
        all(element, 'lightning-button')[0].click();
        element.approvers = approvers('approved', 'pending');
        await Promise.resolve();
        expect(element.shadowRoot.activeElement).toBe(all(element, 'li')[0]);
    });

    it('leaves focus alone when nothing was decided here', async () => {
        const element = mount({ approvers: approvers('pending'), actionable: true });
        element.approvers = approvers('approved');
        await Promise.resolve();
        expect(element.shadowRoot.activeElement).toBeNull();
    });
});
