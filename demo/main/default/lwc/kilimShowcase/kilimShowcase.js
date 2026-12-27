import { LightningElement } from 'lwc';
import LOCALE from '@salesforce/i18n/locale';
import { formatNumber } from 'c/kilimFormat';

// Demo only: every name, number and date here is made up, and nothing is saved.
const STAGES = [
    { value: 'new', label: 'New' },
    { value: 'qualified', label: 'Qualified' },
    { value: 'proposal', label: 'Proposal' },
    { value: 'negotiation', label: 'Negotiation' }
];
const STAGE_TONES = { new: 'indigo', qualified: 'teal', proposal: 'plum', negotiation: 'walnut', won: 'green', lost: 'madder' };

// Tone names, not statuses: a high priority is not an error.
const PRIORITY_VARIANTS = { High: 'madder', Medium: 'saffron', Low: 'stone' };
const OUTCOMES = {
    won: { label: 'Won', variant: 'success' },
    lost: { label: 'Lost', variant: 'error' }
};

const GROUPS = [
    { key: 'open', title: 'Open deals', tone: 'indigo', headingClass: 'kilim-group kilim-open-group' },
    { key: 'won', title: 'Closed won', tone: 'green', headingClass: 'kilim-group kilim-won-group' },
    { key: 'lost', title: 'Closed lost', tone: 'madder', headingClass: 'kilim-group kilim-lost-group' }
];

const SWATCHES = ['indigo', 'teal', 'plum', 'walnut', 'green', 'madder', 'saffron', 'stone'].map((name) => ({
    name,
    swatchClass: `kilim-swatch kilim-tone-${name}`
}));

const THEMES = [
    { value: 'soft', label: 'Soft' },
    { value: 'ledger', label: 'Ledger' },
    { value: 'night', label: 'Night' },
    { value: 'studio', label: 'Studio' }
];
const VIEWS = [
    { value: 'all', label: 'Everything' },
    { value: 'list', label: 'List' },
    { value: 'board', label: 'Board' }
];
const OWNERS = { d1: 'Ada Lee', d2: 'Ben Cole', d3: 'Ada Lee', d4: 'Cem Demir', d5: 'Ben Cole' };

const FILTERS = [
    { name: 'stage', label: 'Stage', options: STAGES },
    { name: 'priority', label: 'Priority', options: Object.keys(PRIORITY_VARIANTS).map((value) => ({ label: value, value })) }
];

const COLUMNS = [
    { key: 'name', label: 'Deal' },
    {
        key: 'stage',
        label: 'Stage',
        type: 'badge',
        variants: STAGE_TONES,
        options: [...STAGES, { value: 'won', label: 'Won' }, { value: 'lost', label: 'Lost' }],
        fill: true,
        summary: true
    },
    {
        key: 'priority',
        label: 'Priority',
        type: 'badge',
        variants: PRIORITY_VARIANTS,
        options: Object.keys(PRIORITY_VARIANTS).map((value) => ({ label: value, value })),
        fill: true,
        summary: true
    },
    { key: 'value', label: 'Value', type: 'number', summary: true },
    { key: 'closes', label: 'Closes', type: 'date' }
];

const deals = () => [
    { id: 'd1', name: 'Amber runner order', stage: 'new', priority: 'Medium', value: 4200, closes: '2027-02-12' },
    { id: 'd2', name: 'Cedar hall carpets', stage: 'new', priority: 'Low', value: 1800, closes: '2027-03-03' },
    { id: 'd3', name: 'Indigo wall pieces', stage: 'qualified', priority: 'High', value: 12500, closes: '2027-01-29' },
    { id: 'd4', name: 'Saffron studio set', stage: 'proposal', priority: 'High', value: 9700, closes: '2027-02-05' },
    { id: 'd5', name: 'Slate lobby rugs', stage: 'negotiation', priority: 'Medium', value: 15300, closes: '2027-01-18' }
];

const approvers = () => [
    { id: 'a1', name: 'Sales lead', status: 'approved', comment: 'Price is within range.', date: '2026-12-21T09:30:00Z' },
    { id: 'a2', name: 'Finance reviewer', status: 'pending' },
    { id: 'a3', name: 'Director', status: 'pending' }
];

const history = () => [
    { id: 'h1', date: '2026-12-18', type: 'Note', title: 'Samples sent', detail: 'Three colour samples.' },
    { id: 'h2', date: '2026-12-21T14:00:00Z', type: 'Call', title: 'Sizes confirmed' }
];

/** Every Kilim part on one page, with made-up data. */
export default class KilimShowcase extends LightningElement {
    stages = STAGES;
    swatches = SWATCHES;
    views = VIEWS;
    themes = THEMES;
    theme = 'soft';
    // Made-up history for the small bars.
    countTrend = [3, 4, 4, 6, 5, 5, 5];
    valueTrend = [21, 26, 30, 28, 36, 41, 44];
    filterDefinitions = FILTERS;
    columns = COLUMNS;

    // Only declared fields are reactive; reset() fills them.
    deals;
    approvers;
    entries;
    search;
    filters;
    selectedKeys;
    currentId;
    count;
    view;
    showOverdue;

    connectedCallback() {
        this.reset();
    }

    reset() {
        this.deals = deals();
        this.approvers = approvers();
        this.entries = history();
        this.search = '';
        this.filters = {};
        this.selectedKeys = [];
        this.currentId = 'd4';
        this.count = 0;
        this.view = 'all';
        this.showOverdue = true;
    }

    dismissOverdue() {
        this.showOverdue = false;
    }

    get visibleDeals() {
        const text = this.search.trim().toLocaleLowerCase(LOCALE);
        return this.deals.filter(
            (deal) =>
                deal.name.toLocaleLowerCase(LOCALE).includes(text) &&
                (!this.filters.stage || deal.stage === this.filters.stage) &&
                (!this.filters.priority || deal.priority === this.filters.priority)
        );
    }
    get rows() {
        return this.visibleDeals.map((deal) => ({ ...deal, stage: deal.outcome ?? deal.stage }));
    }
    get groups() {
        const rows = this.rows;
        return GROUPS.map((group) => ({
            ...group,
            rows: rows.filter((row) => (OUTCOMES[row.stage] ? row.stage : 'open') === group.key)
        }))
            .filter((group) => group.rows.length)
            .map((group) => ({ ...group, count: group.rows.length === 1 ? '1 deal' : `${group.rows.length} deals` }));
    }
    get board() {
        const visible = this.visibleDeals;
        return STAGES.map((stage) => ({
            id: stage.value,
            label: stage.label,
            tone: STAGE_TONES[stage.value],
            summary: formatNumber(this.sumOf(visible.filter((deal) => deal.stage === stage.value))),
            cards: visible
                .filter((deal) => deal.stage === stage.value)
                .map((deal) => ({
                    id: deal.id,
                    title: deal.name,
                    subtitle: formatNumber(deal.value),
                    avatarName: deal.name,
                    owner: OWNERS[deal.id],
                    badgeLabel: OUTCOMES[deal.outcome]?.label ?? deal.priority,
                    badgeVariant: OUTCOMES[deal.outcome]?.variant ?? PRIORITY_VARIANTS[deal.priority]
                }))
        }));
    }

    get pageClass() {
        return `kilim-page kilim-theme kilim-theme-${this.theme}`;
    }
    get showList() {
        return this.view !== 'board';
    }
    get showBoard() {
        return this.view !== 'list';
    }
    /** The next approval, then the open deals with a high priority. */
    get queue() {
        const approver = this.approvers.find((step) => step.status === 'pending');
        const approval = approver
            ? [{ id: approver.id, title: approver.name, subtitle: 'Approval is waiting', tone: 'walnut', actionLabel: 'Approve', primary: true }]
            : [];
        const high = this.openDeals
            .filter((deal) => deal.priority === 'High')
            .map((deal) => ({ id: deal.id, title: deal.name, subtitle: `High priority, ${formatNumber(deal.value)}`, tone: 'plum', actionLabel: 'Open' }));
        return [...approval, ...high];
    }

    get current() {
        return this.deals.find((deal) => deal.id === this.currentId);
    }
    get badgeLabel() {
        return OUTCOMES[this.current.outcome]?.label ?? 'Open';
    }
    get badgeVariant() {
        return OUTCOMES[this.current.outcome]?.variant ?? 'info';
    }
    get fields() {
        const { value, priority, closes, stage } = this.current;
        return [
            { label: 'Value', value, type: 'number' },
            { label: 'Priority', value: priority },
            { label: 'Stage', value: this.stageName(stage) },
            { label: 'Closes', value: closes, type: 'date' }
        ];
    }
    get actions() {
        const ended = Boolean(this.current.outcome);
        return [
            { name: 'won', label: 'Mark won', variant: 'brand', disabled: ended },
            { name: 'lost', label: 'Mark lost', disabled: ended },
            { name: 'reopen', label: 'Reopen', disabled: !ended }
        ];
    }

    get openDeals() {
        return this.deals.filter((deal) => !deal.outcome);
    }
    get openCount() {
        return this.openDeals.length;
    }
    get openValue() {
        return formatNumber(this.sumOf(this.openDeals));
    }
    get countByStage() {
        return STAGES.map((stage) => ({
            label: stage.label,
            tone: STAGE_TONES[stage.value],
            value: this.openDeals.filter((deal) => deal.stage === stage.value).length
        }));
    }
    get valueByStage() {
        return STAGES.map((stage) => ({
            tone: STAGE_TONES[stage.value],
            value: this.sumOf(this.openDeals.filter((deal) => deal.stage === stage.value))
        }));
    }
    get valueNote() {
        const values = this.valueByStage.map((part) => part.value);
        const top = values.indexOf(Math.max(...values));
        const total = values.reduce((sum, value) => sum + value, 0);
        return total ? `${Math.round((values[top] / total) * 100)}% is in ${STAGES[top].label}` : 'No open value';
    }
    get highShare() {
        return [
            { value: this.highCount, tone: 'madder' },
            { value: this.openCount - this.highCount, tone: 'muted' }
        ];
    }
    get highNote() {
        return `of ${this.openCount} open deals`;
    }
    get highCount() {
        return this.deals.filter((deal) => deal.priority === 'High' && !deal.outcome).length;
    }
    get wonCount() {
        return this.deals.filter((deal) => deal.outcome === 'won').length;
    }
    get wonDelta() {
        return this.wonCount ? `+${this.wonCount}` : undefined;
    }
    get wonDirection() {
        return this.wonCount ? 'up' : undefined;
    }
    get wonNote() {
        return this.wonCount ? 'Closed as won' : 'Nothing closed yet';
    }
    get noMatch() {
        return this.visibleDeals.length === 0;
    }
    get selectionText() {
        // Only rows on screen are counted; the others stay selected for when they come back.
        const shown = new Set(this.visibleDeals.map((deal) => deal.id));
        return `${this.selectedKeys.filter((key) => shown.has(key)).length} selected`;
    }

    sumOf(deals) {
        return deals.reduce((sum, deal) => sum + deal.value, 0);
    }
    stageName(value) {
        return STAGES.find((stage) => stage.value === value).label;
    }
    record(title, type = 'Change') {
        this.count += 1;
        this.entries = [...this.entries, { id: `e${this.count}`, date: new Date().toISOString(), type, title }];
    }
    update(id, changes) {
        this.deals = this.deals.map((deal) => (deal.id === id ? { ...deal, ...changes } : deal));
    }

    handleFilter(event) {
        const { search, filters } = event.detail;
        this.search = search;
        this.filters = filters;
    }
    clearFilters() {
        this.search = '';
        this.filters = {};
    }
    showHigh() {
        this.search = '';
        this.filters = { priority: 'High' };
    }

    handleTheme(event) {
        this.theme = event.detail.value;
    }
    handleView(event) {
        this.view = event.detail.value;
    }
    handleQueue(event) {
        const { id } = event.detail;
        if (this.approvers.some((step) => step.id === id)) {
            this.decide(id, 'approved', 'approved');
        } else {
            this.currentId = id;
        }
    }

    handleRow(event) {
        this.currentId = event.detail.key;
    }
    handleSelection(event) {
        this.selectedKeys = event.detail.keptKeys;
    }

    handleCell(event) {
        const { key, field, value } = event.detail;
        const { name } = this.deals.find((deal) => deal.id === key);
        if (field === 'stage') {
            this.update(key, OUTCOMES[value] ? { outcome: value } : { stage: value, outcome: undefined });
            this.record(`${name}: ${OUTCOMES[value]?.label ?? `stage changed to ${this.stageName(value)}`}`);
        } else {
            this.update(key, { priority: value });
            this.record(`${name}: priority changed to ${value}`);
        }
        this.currentId = key;
    }

    handleMove(event) {
        const { cardId, toColumn, toIndex } = event.detail;
        const moved = { ...this.deals.find((deal) => deal.id === cardId), stage: toColumn };
        const others = this.deals.filter((deal) => deal.id !== cardId);
        // The index counts only the cards on screen, so place it before the card shown there.
        const after = this.visibleDeals.filter((deal) => deal.id !== cardId && deal.stage === toColumn)[toIndex];
        const at = after ? others.findIndex((deal) => deal.id === after.id) : others.length;
        others.splice(at, 0, moved);
        this.deals = others;
        this.currentId = cardId;
        this.record(`${moved.name} moved to ${this.stageName(toColumn)}`);
    }
    handleStage(event) {
        const { value } = event.detail;
        this.update(this.currentId, { stage: value, outcome: undefined });
        this.record(`${this.current.name}: stage changed to ${this.stageName(value)}`);
    }
    handleHeaderAction(event) {
        const { name } = event.detail;
        this.update(this.currentId, { outcome: name === 'reopen' ? undefined : name });
        this.record(`${this.current.name}: ${OUTCOMES[name]?.label ?? 'Reopened'}`);
    }

    handleApprove(event) {
        this.decide(event.detail.id, 'approved', 'approved');
    }
    handleReject(event) {
        this.decide(event.detail.id, 'rejected', 'rejected');
    }
    decide(id, status, verb) {
        const date = new Date().toISOString();
        this.approvers = this.approvers.map((step) => (step.id === id ? { ...step, status, date } : step));
        this.record(`${this.approvers.find((step) => step.id === id).name} ${verb}`, 'Approval');
    }
}
