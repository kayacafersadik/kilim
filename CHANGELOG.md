# Changelog

## 0.7.1 — 2026-12-30

- Related list, keyboard: Escape closes the paste or import panel. The focus no longer drops to the top of the page after Close or Cancel, and Add row moves it into the new row.

## 0.7.0 — 2026-12-30

- Kilim Related List and data list: where the region is narrow, each record is a card with its first field as the title, the state of an unsaved record beside it, and a **Sort by** choice. The layout follows the width of the component, not of the screen.

## 0.6.1 — 2026-12-30

Fixes from a test with worst-case made-up data.

- Kilim Player (record page): a long file name without spaces wraps instead of pushing the size out of a narrow list.
- Kilim Related List, paste or import: a value longer than its field is marked before Save.
- Kilim Related List: a row a duplicate rule refuses says so and offers **Open the matching record**.
- Kilim Shelf: pointing at a tile shows the whole file name.

## 0.6.0 — 2026-12-29

- **Kilim Related List**: **Paste or import** adds up to 200 rows from a spreadsheet or a CSV file, with column matching in the headings, fixes in the cells, a duplicate-email warning and a thread per row; nothing is written until Save. Data list, opt-in: column `source` with the `sourcechange` event, mark `issues`, `focusRow`.
- **Kilim Record Banner**: a record page warning banner driven by `errorRules`, `warningRules` and `infoRules`, with a recipe: `docs/record-banner-recipe.md`.
- Kilim Shelf: drag the corner of the preview to widen and heighten it; the size is remembered in the browser.
- Kilim Shelf and Kilim Player (record page): the file area no longer grows with the number of files; a `size` property (`short`, `standard`, `tall`) sets its height and it scrolls inside. On the shelf, move, category and tags sit behind **Edit details**, the arrow keys move through the grid, and narrow regions show a small preview.
- **Kilim Related List**: add and delete rows (`allowAdd`, `allowDelete`, off by default), lookups to one object edited with a record search, `colourRules` to fill cells by value, and a change trail: old and new values side by side, counts of changed, added and to-delete rows, undo per item, one Save.
- **Upgrade note:** on pages that already have the list, lookups that point to one object become editable.
- Data list, all opt-in: `marks` with the `rowaction` event, `editMode="click"`, column `picker` with the `celledit` event, column `tones`.
- A recipe for the related list: `docs/related-list-recipe.md`. Turkish texts for the new labels.
- Kilim Shelf redesign: preview tiles, the selected file shown large, coloured folder pills, single-file move and download, `theme` (light or dark) and `accentColor` record page properties. The first listed file is selected by default; nested folders show as "Parent / Child".
- Kilim Shelf: a file just uploaded whose preview is not ready is asked again up to three times; a file without a preview shows its extension in the large view too; the upload control stays readable on the dark theme.
- A setup recipe for agents and people: `docs/shelf-recipe.md`.
- A mascot logo in `docs/brand`; a new shelf screenshot; alert and skeleton in the plain HTML reference.
- New parts: `kilimAlert` (a message inside the page) and `kilimSkeleton` (content still loading).
- Layout classes (`kilimLayout`: `kilim-grid`, `kilim-split`, `kilim-stack`, `kilim-row`) and a card class (`kilimCard`).
- Not tried: pasting from the system clipboard and dragging a file from the desktop onto the import panel, and the `it-CH` and `mt-MT` date formats in a browser.

## 0.5.0 — 2026-12-27

- **Kilim Related List**: a record page component that lists child records and edits them in place, with the `Kilim_Related_List` permission set and Turkish texts.
- Data list: editable cells (`editable`, `multiline`) and the `datetime`, `checkbox` and `picklist` column types.
- Not tried for the related list: Turkish on screen, narrow screens, dark mode and the themes. Editing a sorted column can move the row, and unsaved changes are lost without a warning when you leave the page.

## 0.4.0 — 2026-12-27

- Four themes in `kilimThemes`: soft (the default), ledger, night and studio; the Showcase can switch between them. See `docs/design-language.md`.
- A soft colour scale of eight tones (ground, ink, strong) in place of the org theme colour; see `docs/design-language.md`. Showcase lists it.
- Data list: filled cells with a picker (`fill`, `options`, `cellchange`), column `summary` and a `tone` stripe.
- Kanban: tinted column headers (`tone`). Stat tile: titled card and `legend`.
- New parts: `kilimAvatar`, `kilimTabs`, `kilimQueue`. Stat tile: `mark`, `trend`, `tone`, `deltaVariant`. Kanban cards: `avatarName`, `owner`.
- Showcase: open and closed deals in their own lists; tabs, a waiting queue and richer cards.

## 0.3.1 — 2026-12-27

- Removed the toothed edge of the record header and the stepped shape of the stage path.
- Component reference in `docs/components.md`; fuller roadmap.

## 0.3.0 — 2026-12-27

- A new look for the building parts in the org theme colour: woven edge and initials on the record header, stepped stage path, connected timeline and approval steps, drawn badge icons.
- Stat tile: `note` and `segments`. Data list: `bar` on a number column. Kanban: `summary` on a column.
- Showcase: figures in one strip, two columns on wide screens.

## 0.2.0 — 2026-12-27

- Building parts in `ui/`: badge, empty state, stat tile, design tokens and formatting helpers.
- `flow/`: stage path, timeline, approval steps.
- `records/`: record header, filter bar, data list, kanban.
- `demo/`: the Kilim Showcase tab with made-up data.
- Screen texts and Apex error messages are Custom Labels.
- Optional Turkish translations in `tr/`; they now need `ui/`, `flow/` and `records/` installed too.
- Shelf and player: class names are prefixed so Lightning global styles cannot reach them; the shelf shows the move bar below the file list.

## 0.1.0 — 2026-12-26

First release.

- Kilim Player: plays the video, audio and images of a record; read-only.
- Kilim Shelf: folders, categories, tags, search, type filter, drag and drop and upload for the files of a record.
- Each piece deploys from its own folder with its own permission set.
