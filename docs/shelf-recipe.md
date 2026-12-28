# Agent recipe: Kilim Shelf

For an agent or an admin adding the file shelf to a record page. Data and access are described in [shelf.md](shelf.md).

## Use it when

- Users keep many files on a record and need folders, a category, tags, search, a type filter and preview.

## Do not use it when

- The files must be in Salesforce Libraries, or in folders shared with other records: Kilim folders belong to one record.
- The page is not a Lightning record page (the only supported target).
- A record has more than 500 files: the shelf shows 500 and says the list is cut.

## Contract

| Item | Value |
|---|---|
| Component | `c-kilim-shelf` (**Kilim Shelf** in App Builder) |
| Input | `recordId`, set by the record page |
| Properties | `theme`: `light` (default) or `dark`. `size`: `short`, `standard` (default) or `tall`, the height of the file area (360, 480 or 640 px); the files scroll inside it. `accentColor`: a hex value such as `#b04a33`; empty or invalid uses the default |
| Events | none |
| Permission set | `Kilim_Shelf` |
| Editing | only for users who can edit the record; others can look and download |
| Data | files stay in Salesforce Files; folders in `Kilim_Folder__c`, category and tags in `Kilim_File_Info__c` |
| Limits | 500 files, folder depth 3, folder name 80 characters, tags 255 characters |

## Set up

1. Deploy.

   ```
   sf project deploy start --source-dir files --source-dir player --source-dir shelf --target-org <alias>
   ```

   Turkish labels are optional and cover the whole library. Enable Translation Workbench and Turkish first, install the other pieces, then deploy `tr`:

   ```
   sf project deploy start --source-dir ui --source-dir flow --source-dir records --target-org <alias>
   sf project deploy start --source-dir tr --target-org <alias>
   ```

2. Give each user access (without `--on-behalf-of`, only the CLI user gets it): `sf org assign permset --name Kilim_Shelf --on-behalf-of <username> --target-org <alias>`
3. In App Builder, drag **Kilim Shelf** onto a wide region of the record page, save and activate. Ask the person before activating: it changes the page for its users.

## Check

Open a record with files. The folders and the file count appear. A user without edit access sees no upload, move or folder buttons, and can still preview and download.
