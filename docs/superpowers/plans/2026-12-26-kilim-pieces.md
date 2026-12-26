# Kilim Pieces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split Kilim into `files`, `player` and `shelf`, and make the player work on a record page without the shelf.

**Architecture:** One repository at `~/Documents/kilim` with three package directories. `files` depends on nothing, `player` on `files`, `shelf` on both. The player gains a record-page wrapper with its own small read-only Apex class.

**Tech Stack:** LWC, Apex (API 66.0), sfdx-lwc-jest, Salesforce CLI, org alias `portfolio-dev`.

**Spec:** `docs/specs/2026-12-26-kilim-pieces-design.md`

## Global Constraints

- Existing component, class, object and permission set names do not change.
- `player/` uses no `Kilim_*__c` object and imports nothing from `shelf/`.
- Git stays local: no remote, no push. History of the old `shelf` repository is kept.
- UI and code strings are English. Test data is made up.
- `sf` commands carry `--target-org portfolio-dev`.

## Review Focus

- A record with no files: shows `No files here yet.`, no player.
- Moving from one record to another: the chosen file does not carry over.
- A user without access to the record: an error message, no file names.
- More than 200 files: the 200 newest, with `Only the 200 most recently changed files are shown.`
- The server call fails: the message is shown, not an endless spinner.

---

### Task 1: One repository, three package directories

**Files:**
- Move: `shelf/.git`, `.gitignore`, `.forceignore`, `jest.config.js`, `package.json`, `sfdx-project.json`, `node_modules` (symlink), `force-app/`, `docs/` to `~/Documents/kilim/`
- Move inside the repo: `force-app/main/default/lwc/kilimFiles` to `files/main/default/lwc/`; `lwc/kilimPlayer` to `player/main/default/lwc/`; `lwc/kilimShelf`, `classes`, `objects`, `permissionsets` to `shelf/main/default/`
- Create: `README.md`

**Interfaces:**
- Produces: package directories `files`, `player`, `shelf` in `sfdx-project.json` (`shelf` is the default).

- [ ] **Step 1:** Record the baseline: `npm test` in `shelf/`. Expected: 14 passed.
- [ ] **Step 2:** Rename `shelf` to `shelf-repo`, move its contents listed above to `~/Documents/kilim`, remove the empty `shelf-repo`. `git status` at the root shows no modified or deleted tracked file.
- [ ] **Step 3:** `git mv` the sources into the three directories; set `packageDirectories`; add `spike/` to `.gitignore`.
- [ ] **Step 4:** `npm test`. Expected: 14 passed. If `c/...` imports do not resolve, fix `jest.config.js`.
- [ ] **Step 5:** Write `README.md`: what each piece is, what it depends on, and the deploy command for `files` + `player` and for all three.
- [ ] **Step 6:** `sf project deploy start --source-dir files --source-dir player --source-dir shelf --target-org portfolio-dev --dry-run --test-level RunSpecifiedTests --tests KilimShelfControllerTest`. Expected: Succeeded, 7 tests pass.
- [ ] **Step 7:** Commit everything including `docs/` and `ROADMAP.md`, after noting at the top of `ROADMAP.md` that the pieces design replaces its version table.

### Task 2: The player on a record page

**Files:**
- Create: `player/main/default/classes/KilimPlayerController.cls`, `KilimPlayerControllerTest.cls` (+ meta files)
- Create: `player/main/default/lwc/kilimRecordPlayer/` (js, html, css, meta, `__tests__/kilimRecordPlayer.test.js`)
- Create: `player/main/default/permissionsets/Kilim_Player.permissionset-meta.xml` (class access only)

**Interfaces:**
- Consumes: `c-kilim-player` with `file={ documentId, versionId, title, extension, size }`; `formatSize` from `c/kilimFiles`.
- Produces: `KilimPlayerController.getFiles(Id recordId)`, `@AuraEnabled(cacheable=true)`, returns `KilimPlayerController.Playlist { Boolean truncated; List<FileRow> files; }` with the `FileRow` fields above. Component `kilimRecordPlayer`, master label `Kilim Player`, target `lightning__RecordPage`, `@api recordId`.

- [ ] **Step 1:** Apex tests, set up like `KilimShelfControllerTest` (files linked to an Account; the stranger has profile `Minimum Access - Salesforce`):
  - `returnsTheFilesOfTheRecord`: two files in, two rows out with title, extension, versionId.
  - `rejectsAUserWithoutAccessToTheRecord`: `AuraHandledException` with `You do not have access to this record.`
  - `keepsTheNewest200`: with the limit lowered through a `@TestVisible` `maxFiles` of 1 and two files, one row and `truncated == true`.
- [ ] **Step 2:** Write `getFiles`: check `UserRecordAccess` before reading, then query `ContentDocumentLink` `WITH USER_MODE`, newest first, `maxFiles` = 200.
- [ ] **Step 3:** Jest tests, each written and seen failing before the code:
  - `lists the files and plays the chosen one`
  - `says when the record has no files` (`No files here yet.`)
  - `forgets the chosen file when the record changes`
  - `shows the server error instead of a spinner`
  - `says when only the newest files are shown`
- [ ] **Step 4:** Write the component and the permission set; add both commands to the README.
- [ ] **Step 5:** `npm test`. Expected: 19 passed.
- [ ] **Step 6:** Dry run of all three directories with both test classes. Expected: Succeeded, 10 tests pass.
- [ ] **Step 7:** Commit.

### Task 3: Check in the org

- [ ] **Step 1:** Independence: `grep -rnE "kilimShelf|KilimShelf|Kilim_(Folder|File_Info)" player files` finds nothing. A dry run cannot prove this, because the org already holds the shelf.
- [ ] **Step 2:** Deploy all three directories; assign `Kilim_Player`.
- [ ] **Step 3:** Add `Kilim Player` to the page `Kilim_Account_Page` (an org change; the page is not in the repository).
- [ ] **Step 4:** On "Northwind Bakery (demo)": the player lists the files and plays the video; the shelf still lists, opens a folder and plays.
- [ ] **Step 5:** Report what was seen and what was not tried.
