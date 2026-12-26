# Kilim as separate pieces

Status: approach chosen by the user (one repository, separate folders). This text awaits approval. Date: 2026-12-26.
It replaces the version table in ROADMAP.md, which described one core with components on top.

## Intent
Small components that install on their own and together make a kit. Someone who wants one piece should not have to take the rest.

## Layout

| Folder | Holds | Depends on |
|---|---|---|
| `files/` | `kilimFiles` helpers (file kind, size, folder tree) and their tests | nothing |
| `player/` | `kilimPlayer`, plus a record-page wrapper | `files/` |
| `shelf/` | `kilimShelf`, its controller, two objects, permission set | `files/`, `player/` |

- One git repository at `~/Documents/kilim`, keeping the history of today's `shelf` repository. (assistant's call)
- Each folder is a package directory in one `sfdx-project.json`. A piece is deployed with its dependencies, for example `--source-dir files --source-dir player`.
- Something moves into a shared folder only when a second piece needs it.
- Component names do not change, so the deployed org needs no cleanup.

## The player on its own
Today the player only receives a file from the shelf. To stand alone it needs `kilimRecordPlayer`, a component an admin can put on a record page: it lists the record's files and plays the chosen one. It needs a small read-only Apex class with a test; no custom objects. (assistant's proposal)

## Approaches considered
- One repository, separate folders (chosen): one test setup and version, no copied code; pieces have no version of their own.
- One repository per piece: each looks like its own product; shared code is copied or needs package dependencies.
- Unlocked packages: install links; packaging work, can be added once the pieces settle.

## Done when
- Jest passes from the new layout and the shelf's Apex tests pass.
- `files` + `player` deploy without the shelf (checked with a dry run), and the player works on a record page.
- The full set deploys and behaves as it does today.
- A README says what each piece is and how to install it.

## Not in this step
Publishing to GitHub, unlocked packages, new components, renaming.
