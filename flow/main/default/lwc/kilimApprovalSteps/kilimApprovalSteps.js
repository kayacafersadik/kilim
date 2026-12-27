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
 * unless an earlier step was rejected.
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
            const status = Object.prototype.hasOwnProperty.call(STATUS, approver.status) ? approver.status : 'pending';
            const canAct = this.actionable && open && status === 'pending';
            // Only the first step that is pending or rejected can be the open one.
            if (status === 'pending' || status === 'rejected') {
                open = false;
            }
            return {
                ...approver,
                ...STATUS[status],
                key: approver.id || `step-${index}`,
                index,
                number: index + 1,
                canAct,
                when: readDate(approver.date)
            };
        });
    }

    handleAction(event) {
        const { name, index } = event.currentTarget.dataset;
        const { id } = this.approvers[Number(index)];
        this.dispatchEvent(new CustomEvent(name, { detail: { id } }));
    }
}
