# Kilim

Small Salesforce Lightning Web Components for the files of a record. Each piece installs on its own; together they make a kit.

A kilim is a woven rug: separate threads, one piece.

**Version 0.1.0.** Tried in one Developer Edition org, with made-up demo data.

## Shelf

Folders, categories, tags, search and a type filter on a record page. Files stay in Salesforce Files.

![The shelf on an Account record: four files, one folder, a category and two tags](docs/images/shelf.png)

## Player

Video, audio and images of a record, played on the record page. Read-only.

![The player on an Account record, with a video selected above the file list](docs/images/player.png)

## Who it is for

Salesforce admins and developers whose users keep recordings, images and documents on records and want to open and sort them where they are.

## Pieces

| Folder | What it is | Needs |
|---|---|---|
| `files/` | Helpers: file kind, size, folder tree | nothing |
| `player/` | The "Kilim Player" component | `files/` |
| `shelf/` | The "Kilim Shelf" component | `files/`, `player/` |
| `tr/` | Turkish translations (optional) | all of the above |

## Install

You need the [Salesforce CLI](https://developer.salesforce.com/tools/salesforcecli) and an org you are signed in to.

Player only:

```bash
sf project deploy start --source-dir files --source-dir player --target-org <alias>
```

Everything:

```bash
sf project deploy start --source-dir files --source-dir player --source-dir shelf --target-org <alias>
```

Then:

1. Assign the permission set of the piece you use: `Kilim_Player` or `Kilim_Shelf`.
2. Open a record, choose **Setup > Edit Page**, drag **Kilim Player** or **Kilim Shelf** onto the page, save and activate.

### Turkish (optional)

Enable **Setup > Translation Workbench** and Turkish first, install everything, then:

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

[Changes](CHANGELOG.md) · [What is next](ROADMAP.md)

## License

[MIT](LICENSE)
