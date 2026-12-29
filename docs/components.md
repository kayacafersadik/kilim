# Components

The fifteen building parts, with an example of each. They show what you pass in and fire events; they read and write no records. Use them inside your own Lightning Web Component (they are not exposed in App Builder). The [showcase](../demo/main/default/lwc/kilimShowcase) uses all of them together.

In the examples, `handle…` is your own method and the other names in braces are your own properties.

| Folder | Components |
|---|---|
| `ui/` | [Badge](#badge), [Stat tile](#stat-tile), [Empty state](#empty-state), [Avatar](#avatar), [Tabs](#tabs), [Alert](#alert), [Skeleton](#skeleton); [layout and card classes](#layout-and-card-classes) |
| `flow/` | [Stage path](#stage-path), [Timeline](#timeline), [Approval steps](#approval-steps), [Queue](#queue) |
| `records/` | [Record header](#record-header), [Filter bar](#filter-bar), [Data list](#data-list), [Kanban](#kanban) |

## Badge

A short status in a soft-coloured label.

```html
<c-kilim-badge label="Paid" variant="success"></c-kilim-badge>
```

`variant`: `neutral` (default), `info`, `success`, `warning`, `error`, or a tone of the [colour scale](design-language.md#colour-scale): `indigo`, `teal`, `plum`, `walnut`, `green`, `madder`, `saffron`, `stone`.

## Stat tile

One number with its name.

```html
<c-kilim-stat-tile label="High priority" value="2" note="of 5 open deals" segments={share} clickable onselect={handleSelect}></c-kilim-stat-tile>
```

```js
share = [{ value: 2, tone: 'warning' }, { value: 3, tone: 'muted' }];
```

- `segments` draws a share bar; `tone` is `accent` (default), `warning`, `muted` or a tone. With `legend`, segments that have a `label` are listed under the bar. The bar is decoration for screen readers, so put its meaning in `note`.
- `delta` with `delta-direction` (`up`, `down`, `flat`) shows a change. `delta-variant` (`success`, `error`, …) gives it a colour; without it there is none, because up is not always good.
- `mark` (one or two characters) sits beside the number; `trend` (numbers, oldest first) draws small bars. Both use `tone`, default `indigo`, and are decoration.
- `href` makes the tile a link; `clickable` makes it a button that fires `select`.

## Empty state

Says that there is nothing here, and what can be done.

```html
<c-kilim-empty-state title="No deals yet" text="Create the first one." action-label="New deal" onaction={handleNew}></c-kilim-empty-state>
```

## Avatar

The initials of a name on a tone. It is decoration, so show the name beside it.

```html
<c-kilim-avatar name="Ada Lee" tone="teal"></c-kilim-avatar>
```

## Tabs

One choice of a few views, as pressed buttons. Show the content of the chosen view yourself.

```html
<c-kilim-tabs tabs={views} value={view} label="View" onselect={handleView}></c-kilim-tabs>
```

```js
views = [{ value: 'list', label: 'List' }, { value: 'board', label: 'Board', count: 5 }];
handleView(event) {
    const { value } = event.detail;
}
```

## Alert

A message inside the page, with up to two buttons.

```html
<c-kilim-alert variant="warning" title="2 invoices are overdue" text="The oldest is 18 days late." action-label="View" dismissible onaction={handleView} ondismiss={handleDismiss}></c-kilim-alert>
```

`variant`: `info` (default), `success`, `warning` or `error`. An error interrupts a screen reader; the others wait. `dismiss` does not hide the alert: remove it yourself.

## Skeleton

Grey bars in place of content that is still loading.

```html
<c-kilim-skeleton lwc:if={isLoading} lines="4" label="Loading deals"></c-kilim-skeleton>
```

`lines`: 1 to 12, default 3. `label` is what a screen reader says, default "Loading".

## Layout and card classes

Classes for your own markup, not components. Import what you use in your component's CSS:

```css
@import 'c/kilimTokens';
@import 'c/kilimLayout';
@import 'c/kilimCard';
```

```html
<div class="kilim-grid">
    <div class="kilim-card">…</div>
    <div class="kilim-card">…</div>
</div>
```

| Class | Does |
|---|---|
| `kilim-grid` | equal columns, as many as fit; set `--kilim-min` for the smallest column (default `15rem`) |
| `kilim-split` | a wide first part and a narrow second one; the second moves below when there is no room |
| `kilim-stack` | one under the other, evenly spaced |
| `kilim-row` | side by side, wrapping |
| `kilim-card` | a bordered panel on the theme's surface |

For fixed column widths and margins use `lightning-layout` or the SLDS classes.

## Queue

What is waiting for the user, one action each.

```html
<c-kilim-queue items={waiting} onaction={handleAction}></c-kilim-queue>
```

```js
waiting = [{ id: 'q1', title: 'Discount approval', subtitle: 'Cedar hall', tone: 'walnut', actionLabel: 'Approve', primary: true }];
handleAction(event) {
    const { id } = event.detail;
}
```

`emptyText` replaces the line shown when there is nothing.

## Stage path

The stages of a process and where it is.

```html
<c-kilim-stage-path stages={stages} current="proposal" selectable onselect={handleStage}></c-kilim-stage-path>
```

```js
stages = [{ value: 'new', label: 'New' }, { value: 'proposal', label: 'Proposal' }];
handleStage(event) {
    const { value } = event.detail;
}
```

`outcome` is `won` or `lost` when the process has ended.

## Timeline

Activity entries grouped by day, newest first (`oldest-first` turns it round).

```html
<c-kilim-timeline entries={entries} empty-title="No activity"></c-kilim-timeline>
```

```js
entries = [{ id: '1', date: '2026-12-21T14:00:00Z', type: 'Call', title: 'Sizes confirmed', detail: 'Three sizes.' }];
```

## Approval steps

Approvers in order.

```html
<c-kilim-approval-steps approvers={approvers} actionable onapprove={handleApprove} onreject={handleReject}></c-kilim-approval-steps>
```

```js
approvers = [
    { id: 'a1', name: 'Sales lead', status: 'approved', comment: 'In range.', date: '2026-12-21T09:30:00Z' },
    { id: 'a2', name: 'Finance', status: 'pending' }
];
handleApprove(event) {
    const { id } = event.detail;
}
```

`status`: `pending`, `approved`, `rejected`, `skipped`. With `actionable`, the first pending step has the buttons, unless an earlier step was rejected. The component does not save the decision.

## Record header

Name, status, key fields and actions.

```html
<c-kilim-record-header title="Saffron studio set" badge-label="Open" badge-variant="info" fields={fields} actions={actions} onaction={handleAction}></c-kilim-record-header>
```

```js
fields = [{ label: 'Value', value: 9700, type: 'number' }, { label: 'Closes', value: '2027-02-05', type: 'date' }];
actions = [{ name: 'won', label: 'Mark won', variant: 'brand' }, { name: 'lost', label: 'Mark lost' }];
handleAction(event) {
    const { name } = event.detail;
}
```

`subtitle` adds a line under the title. A field may have an `href`.

## Filter bar

A search box, select filters and a chip for each chosen filter.

```html
<c-kilim-filter-bar filters={filters} search={search} values={values} onchange={handleFilter}></c-kilim-filter-bar>
```

```js
filters = [{ name: 'stage', label: 'Stage', options: [{ label: 'New', value: 'new' }] }];
handleFilter(event) {
    const { search, filters } = event.detail;
}
```

It only reports the choice; you filter the rows.

## Data list

A sortable table. On a narrow screen each row becomes a block. [Kilim Related List](../README.md#editable-related-list) uses it on record pages.

```html
<c-kilim-data-list columns={columns} rows={rows} selectable clickable onrowclick={handleRow} onselectionchange={handleSelection}></c-kilim-data-list>
```

```js
columns = [
    { key: 'name', label: 'Deal' },
    { key: 'priority', label: 'Priority', type: 'badge', variants: { High: 'warning' } },
    { key: 'value', label: 'Value', type: 'number', bar: true }
];
rows = [{ id: 'd1', name: 'Amber runner order', priority: 'High', value: 4200 }];
```

- `type`: `text` (default), `number`, `date`, `datetime`, `checkbox`, `picklist`, `badge`. `bar` draws a number against the largest one.
- `editable: true` (not on a badge column) puts a control in each cell: text (`multiline: true` for a text area), number, date, checkbox, or a picklist from `options`. A change fires `cellchange` `{ key, field, value, row }`, with `null` for an empty control; pass new `rows`, or `preventDefault()` to refuse. In a `clickable` list the first cell stays the button that opens the row.
- `fill: true` on a badge column colours the whole cell. With `options: [{ label, value }]` the cell is a picker that fires `cellchange` `{ key, field, value, row }`; pass new `rows`, or `preventDefault()` to refuse.
- `summary: true` adds a footer: the sum of a number column, or the share of each value of a badge column.
- `tone` draws a stripe down the left side.
- A row is identified by `key-field` (default `id`).
- `tones: { value: tone }` on a column fills each cell that holds that value with a tone of the [colour scale](design-language.md#colour-scale).
- `edit-mode="click"` shows editable cells as buttons and opens the control on click (checkboxes stay as they are). Enter keeps what was typed, Escape gives it up.
- `picker: true` on an editable column is for values you search for yourself, such as lookups: the cell is a button that fires `celledit` `{ key, field, row }`. Show your own search, pass new `rows`, then call `focusCell(key, field)` to give the focus back.
- Rows you filter out stay selected but are not counted. If you pass `selected-keys` back, pass `keptKeys` from the `selectionchange` event.

### Unsaved changes

`marks` shows what you have not saved yet. The list only draws it; you keep the changes and save them.

```html
<c-kilim-data-list columns={columns} rows={rows} marks={marks} edit-mode="click" oncellchange={handleCellChange} onrowaction={handleRowAction}></c-kilim-data-list>
```

```js
columns = [{ key: 'name', label: 'Deal', editable: true, createable: true }];
rows = [{ id: 'new-1', name: '' }, { id: 'd1', name: 'Amber runner' }, { id: 'd2', name: 'Cedar rug' }];
marks = {
    'new-1': { state: 'added', actions: [{ name: 'undo', label: 'Undo' }] },
    d1: { state: 'changed', was: { name: 'Amber' }, actions: [{ name: 'undo', label: 'Undo' }] },
    d2: { state: 'deleted', message: 'This deal is locked.', actions: [{ name: 'undo', label: 'Undo' }] }
};
handleRowAction(event) {
    const { key, name, field } = event.detail;
}
```

- `state` is `added` (kept on top; a cell is editable when its column is `createable`), `changed` or `deleted` (read-only).
- `was: { field: value }` shows the saved value under the new one. Pressing it fires `rowaction` with `name: 'revert'` and the `field`.
- `actions` are buttons at the end of the row; each fires `rowaction` with its `name`.
- `message` is shown under the row. `extra: [column]` asks, under an added row, for fields the table does not show.

### Values to fix and a choice in a heading

`issues` in a mark says what is wrong with a cell. A column's `source` puts a choice above its heading, such as which column of a file feeds it.

```js
columns = [
    {
        key: 'email',
        label: 'Email',
        editable: true,
        createable: true,
        source: { label: 'Column for Email', value: '0', options: [{ label: 'Do not import', value: '' }, { label: 'E-mail', value: '0' }] }
    }
];
rows = [{ id: 'new-1', email: 'ada(at)example.com' }];
marks = {
    'new-1': {
        state: 'added',
        issues: { email: { message: 'Not an email address', asTyped: true, actions: [{ name: 'use', label: 'Use ada@example.com' }] } }
    }
};
```

- `issues: { field: { message, asTyped, actions } }` shows the message and its buttons under the cell. A button fires `rowaction` `{ key, name, field }`. With `asTyped: true` the cell is a text input, so a value its own control could not hold stays in view.
- Picking from a `source` fires `sourcechange` `{ key, value }`, where `key` is the column's; pass new `columns` and `rows`.
- `focusRow(key)` scrolls a row into view and gives the focus to its first control.

## Kanban

Columns of cards, moved by drag and drop or with the arrow buttons. A column's `tone` (a tone, default `indigo`) tints its header.

```html
<c-kilim-kanban columns={board} onmove={handleMove}></c-kilim-kanban>
```

```js
board = [{ id: 'new', label: 'New', summary: '4,200', cards: [{ id: 'd1', title: 'Amber runner order', subtitle: '4,200', badgeLabel: 'High', badgeVariant: 'warning' }] }];
handleMove(event) {
    const { cardId, toColumn, toIndex } = event.detail;
}
```

Your data is not changed by the component: update `columns` yourself. `event.preventDefault()` leaves the card where it was. Drag and drop does not work on most touch screens; the arrows do.

A card with `avatarName` shows initials beside its title; with `owner` it gets a footer with the owner and the badge.
