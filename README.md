# Kilim

Small Salesforce (LWC) components that install on their own and together make a kit.

| Folder | What it is | Needs |
|---|---|---|
| `files/` | Helpers: file kind, size, folder tree | nothing |
| `player/` | Video, audio and image player for the files of a record | `files/` |
| `shelf/` | Folders, categories, tags and search for the files of a record | `files/`, `player/` |

## Install

Player only:

```bash
sf project deploy start --source-dir files --source-dir player --target-org <alias>
```

Everything:

```bash
sf project deploy start --source-dir files --source-dir player --source-dir shelf --target-org <alias>
```

Then assign the permission set of the piece you use: `Kilim_Player` or `Kilim_Shelf`.

## Test

```bash
npm install
npm test
```
