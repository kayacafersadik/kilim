import { LightningElement, api } from 'lwc';
import { readDate } from 'c/kilimFlowDates';
import labelPending from '@salesforce/label/c.Kilim_ApprovalPending';
import labelApproved from '@salesforce/label/c.Kilim_ApprovalApproved';
import labelRejected from '@salesforce/label/c.Kilim_ApprovalRejected';
import labelSkipped from '@salesforce/label/c.Kilim_ApprovalSkipped';
import labelApprove from '@salesforce/label/c.Kilim_ApprovalApprove';
import labelReject from '@salesforce/label/c.Kilim_ApprovalReject';
import labelEmptyTitle from '@salesforce/label/c.Kilim_ApprovalEmptyTitle';

// The status is written in the badge, so it does not depend on colour.
const STATUS = {
    pending: { statusName: labelPending, variant: 'info' },
    approved: { statusName: labelApproved, variant: 'success' },
    rejected: { statusName: labelRejected, variant: 'error' },
    skipped: { statusName: labelSkipped, variant: 'neutral' }
};

/**
 * Approvers in order. With "actionable" the first pending step has buttons that fire "approve" and "reject",
 * unless an earlier step was rejected or has a status this component does not know.
 * The status is pending, approved, rejected or skipped, in any letter case; empty means pending.
 */
export default class KilimApprovalSteps extends LightningElement {
    labels = { approve: labelApprove, reject: labelReject };

    /** [{ id, name, status, comment, date }] in approval order */
    @api approvers = [];
    @api actionable = false;
    @api emptyTitle = labelEmptyTitle;

    get isEmpty() {
        return !this.approvers || this.approvers.length === 0;
    }

    get steps() {
        let open = true;
        return (this.approvers || []).map((approver, index) => {
            const status = String(approver.status || 'pending').toLowerCase();
            const known = Object.prototype.hasOwnProperty.call(STATUS, status);
            const canAct = this.actionable && open && status === 'pending';
            // Only the first step that is pending, rejected or unknown can be the open one.
            if (status !== 'approved' && status !== 'skipped') {
                open = false;
            }
            return {
                ...approver,
                ...(known ? STATUS[status] : { statusName: approver.status, variant: 'neutral' }),
                key: approver.id || `step-${index}`,
                index,
                number: index + 1,
                stepClass: `kilim-step kilim-${known ? status : 'unknown'}`,
                canAct,
                when: readDate(approver.date)
            };
        });
    }

    // The used button goes away with the decision; focus moves to the step instead of the page.
    renderedCallback() {
        if (this.decided === undefined || this.steps[this.decided]?.canAct) {
            return;
        }
        const step = this.template.querySelectorAll('li')[this.decided];
        this.decided = undefined;
        // Not when the user has already moved on to something else.
        if (!this.template.activeElement && document.activeElement !== document.body) {
            return;
        }
        step?.focus();
    }

    handleAction(event) {
        const { name, index } = event.currentTarget.dataset;
        const { id } = this.approvers[Number(index)];
        this.decided = Number(index);
        this.dispatchEvent(new CustomEvent(name, { detail: { id } }));
    }
}
