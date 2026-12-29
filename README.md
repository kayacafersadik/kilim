<p><picture><source media="(prefers-color-scheme: dark)" srcset="docs/brand/kilim-logo-dark.svg"><img src="docs/brand/kilim-logo.svg" alt="Kilim" height="56"></picture></p>

# Kilim

Small Salesforce Lightning Web Components: players and folders for the files of a record, and parts for building your own record screens. Pieces install separately; together they make a kit.

A kilim is a woven rug: separate threads, one piece.

**Site:** <https://kayacafersadik.github.io/kilim/>

**Version 0.6.1.** Tried in a Developer Edition org and a scratch org, with made-up demo data.

## Shelf

Folders, categories, tags, search and a type filter on a record page. Files stay in Salesforce Files.

![The shelf on an Account record: a grid of file tiles with the selected PDF shown large](docs/images/shelf.png)

## Player

Video, audio and images of a record, played on the record page. Read-only.

![The player on an Account record, with a video selected above the file list](docs/images/player.png)

## Editable related list

The children of a record on its record page: edit, add and delete rows, see old and new values side by side, then save once. Drag **Kilim Related List** onto the page and set:

| Property | Value |
|---|---|
| Child object | API name, such as `Contact` |
| Lookup field | the lookup on the child object that points to the record, such as `AccountId` |
| Fields | API names, comma separated, such as `LastName,Email,Phone` (empty: the name) |
| Rows | how many of the newest records, 50 by default, at most 200 |
| Title | optional; the plural name of the object by default |
| Allow add, Allow delete | off by default |
| Colour rules | optional, such as `StageName: Closed Won=green, Closed Lost=madder` |

Where rows can be added, **Paste or import** takes up to 200 of them from a spreadsheet or a CSV file: headings are matched to the columns, values that cannot be read are marked in their cells, and an email address already on the record is pointed out before a duplicate is made. Nothing is written until **Save**. Lookups are not imported, and `.xlsx` files are not read.

Changed, new and to-be-deleted rows are kept until **Save** or **Cancel**. A row the org refuses (a validation rule, a required value, no access) stays changed and shows the org's message; the other rows are saved. The list reads and saves as the current user, so object, field and record access apply.

```bash
sf project deploy start --source-dir ui --source-dir records --target-org <alias>
sf org assign permset --name Kilim_Related_List --target-org <alias>
```

Limits:

- Editable: text, long text, email, phone, URL, number, currency, percent, date, checkbox, picklist, and lookups that point to one object.
- Read-only: lookups to several objects, date and time, multi-select picklists, dependent picklists, rich text (shown without formatting), formulas and other fields that cannot be updated. Address and location fields cannot be listed.
- The lookup search does not apply lookup filters; the org refuses a wrong choice on Save.
- Fields the user cannot read are left out. If the user cannot edit the object, the list says so and is read-only.
- Picklist values are not filtered by record type, and a new record gets the user's default record type.
- Unsaved changes are lost when you leave the page.

**Upgrading from 0.5.0:** on pages that already have the list, lookups that point to one object become editable. Adding and deleting stay off until you turn them on.

![Pasted rows under review in the related list: one email address to fix and one already on the record](docs/images/related-list-import.png)

Full setup, for an agent or a person: [the related list recipe](docs/related-list-recipe.md).

## Warning banner

What is urgent on a record, on its record page: the most severe matching condition large, with the record's own values, and the others one click away. Drag **Kilim Record Banner** onto the page and write rules such as `Phone=: No phone number` under Error rules, Warning rules or Info rules. No Apex and no permission set. It warns; it does not block a save.

![The warning banner on an Account record without a phone number](docs/images/record-banner.png)

Full setup, for an agent or a person: [the record banner recipe](docs/record-banner-recipe.md).

## Building parts

Fifteen components to use inside your own Lightning Web Components. They only show what you pass in and fire events; they read and write no records. (The related list and the record banner above, also in `records/`, do read records.)

| Folder | Components | Needs |
|---|---|---|
| `ui/` | `kilimBadge`, `kilimEmptyState`, `kilimStatTile`, `kilimAvatar`, `kilimTabs`, `kilimAlert`, `kilimSkeleton`; the CSS modules `kilimTokens`, `kilimThemes`, `kilimLayout`, `kilimCard` and formatting helpers `kilimFormat` | nothing |
| `flow/` | `kilimStagePath`, `kilimTimeline`, `kilimApprovalSteps`, `kilimQueue` | `ui/` |
| `records/` | `kilimRecordHeader`, `kilimFilterBar`, `kilimDataList`, `kilimKanban` | `ui/` |
| `demo/` | The "Kilim Showcase" tab: every part with made-up data | `ui/`, `flow/`, `records/` |

Install `ui/` first, or in the same command as what needs it:

```bash
sf project deploy start --source-dir ui --source-dir flow --source-dir records --source-dir demo --target-org <alias>
sf org assign permset --name Kilim_Showcase --target-org <alias>
```

Then open the **Kilim Showcase** tab. Leave out `demo/` if you only want the parts.

**Not in App Builder:** the fifteen components and the helper modules are not exposed (`isExposed` is false), so you cannot drag them onto a page (the related list and the record banner above are exposed). Use them from your own component, for example `<c-kilim-badge label="Paid" variant="success"></c-kilim-badge>`; the properties and events are described in each component's script, and the demo shows them together. Of these, only the showcase appears in App Builder.

Good to know:

- Data list selection: rows that are filtered out stay selected but are not counted. If you pass `selected-keys` back, pass `keptKeys` from the `selectionchange` event.
- Links in the record header and stat tile work for relative, `http`, `https`, `mailto` and `tel` addresses only.
- The look is described in [the design language](docs/design-language.md).

Four themes change the look without changing the parts: soft, ledger, night and studio. See [docs/design-language.md](docs/design-language.md#themes).

## Who it is for

Salesforce admins and developers whose users keep recordings, images and documents on records and want to open and sort them where they are.

## Pieces

| Folder | What it is | Needs |
|---|---|---|
| `files/` | Helpers: file kind, size, folder tree | nothing |
| `player/` | The "Kilim Player" component | `files/` |
| `shelf/` | The "Kilim Shelf" component | `files/`, `player/` |
| `tr/` | Turkish translations (optional) | all of the above and the building parts |

## Install

You need the [Salesforce CLI](https://developer.salesforce.com/tools/salesforcecli) and an org you are signed in to.

Player only:

```bash
sf project deploy start --source-dir files --source-dir player --target-org <alias>
```

Files of a record, everything:

```bash
sf project deploy start --source-dir files --source-dir player --source-dir shelf --target-org <alias>
```

Then:

1. Assign the permission set of the piece you use: `Kilim_Player` or `Kilim_Shelf`.
2. Open a record, choose **Setup > Edit Page**, drag **Kilim Player** or **Kilim Shelf** onto the page, save and activate.

### Turkish (optional)

Enable **Setup > Translation Workbench** and Turkish first, install `files/`, `player/`, `shelf/`, `ui/`, `flow/` and `records/`, then:

```bash
sf project deploy start --source-dir tr --target-org <alias>
```

Users whose language is Turkish see the screens and error messages in Turkish.

## Use

- **Player:** pick a file in the list. Video, audio and images open in the card; other types, such as PDF, open in Salesforce preview. The refresh button reads the list again after an upload.
- **Shelf:** upload or drop files, create folders (three levels), move checked files, set a category and comma-separated tags, then search by name, tag, category or owner.

[How the shelf stores data and checks access](docs/shelf.md)

## Limits

- Player: the 200 most recently changed files of a record. Shelf: 500 files and 200 folders.
- Playback depends on the browser: MP4, MOV, M4V, WebM, MP3, M4A, WAV, PNG, JPG, GIF and WebP are offered. If direct playback fails, files up to 50 MB are loaded first; otherwise use Salesforce preview.
- English, with optional Turkish. Component names in App Builder and permission set names stay English.

## Not tried yet

For the editable related list: Turkish on screen, narrow screens, dark mode, the themes, a keyboard-only walk through, and a user who is not an administrator. Paste or import has only been run in Jest and Apex tests: pasting and dropping a file in a real org have not been tried.

- A user who is not a system administrator, in the user interface (checked in Apex tests with `System.runAs` for a Standard User).
- Phones and dark mode.

## Test

```bash
npm install
npm test
```

Apex tests are in `KilimPlayerControllerTest`, `KilimShelfControllerTest` and `KilimRelatedListControllerTest`.

[Components](docs/components.md) · [Changes](CHANGELOG.md) · [What is next](ROADMAP.md)

## License

[MIT](LICENSE)
