# Kilim

Small Salesforce Lightning Web Components: players and folders for the files of a record, and parts for building your own record screens. Pieces install separately; together they make a kit.

A kilim is a woven rug: separate threads, one piece.

**Site:** <https://kayacafersadik.github.io/kilim/>

**Version 0.4.0.** Tried in a Developer Edition org and a scratch org, with made-up demo data.

## Shelf

Folders, categories, tags, search and a type filter on a record page. Files stay in Salesforce Files.

![The shelf on an Account record: four files, one folder, a category and two tags](docs/images/shelf.png)

## Player

Video, audio and images of a record, played on the record page. Read-only.

![The player on an Account record, with a video selected above the file list](docs/images/player.png)

## Building parts

Thirteen components to use inside your own Lightning Web Components. They only show what you pass in and fire events; they read and write no records.

| Folder | Components | Needs |
|---|---|---|
| `ui/` | `kilimBadge`, `kilimEmptyState`, `kilimStatTile`; the design tokens `kilimTokens` and formatting helpers `kilimFormat` | nothing |
| `flow/` | `kilimStagePath`, `kilimTimeline`, `kilimApprovalSteps` | `ui/` |
| `records/` | `kilimRecordHeader`, `kilimFilterBar`, `kilimDataList`, `kilimKanban` | `ui/` |
| `demo/` | The "Kilim Showcase" tab: every part with made-up data | `ui/`, `flow/`, `records/` |

Install `ui/` first, or in the same command as what needs it:

```bash
sf project deploy start --source-dir ui --source-dir flow --source-dir records --source-dir demo --target-org <alias>
sf org assign permset --name Kilim_Showcase --target-org <alias>
```

Then open the **Kilim Showcase** tab. Leave out `demo/` if you only want the parts.

**Not in App Builder:** the thirteen components and the two helper modules are not exposed (`isExposed` is false), so you cannot drag them onto a page. Use them from your own component, for example `<c-kilim-badge label="Paid" variant="success"></c-kilim-badge>`; the properties and events are described in each component's script, and the demo shows them together. Only the showcase appears in App Builder.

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

- A user who is not a system administrator, in the user interface (checked in Apex tests with `System.runAs` for a Standard User).
- Phones and dark mode.

## Test

```bash
npm install
npm test
```

Apex tests are in `KilimPlayerControllerTest` and `KilimShelfControllerTest`.

[Components](docs/components.md) · [Changes](CHANGELOG.md) · [What is next](ROADMAP.md)

## License

[MIT](LICENSE)
