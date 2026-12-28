# Kilim Shelf: data and access

## Data

Files stay in Salesforce Files. Two custom objects hold the shelf's own data:

- `Kilim_Folder__c`: name, record id, parent folder.
- `Kilim_File_Info__c`: record id, document id, folder, category, tags; one row per record and file.

Deleting a folder moves its files and subfolders up one level. The shelf never deletes a file.

## Access

- Every Apex call first checks the caller's access to the record (`UserRecordAccess`); changes need edit access.
- Files are read in user mode, so a user sees only files they may see. Changes accept only files linked to the record.
- The two objects are private and the permission set grants nothing on them. Their rows are read and written in system mode by one inner class, after the access check, so users cannot reach them through the API or reports. Users with "View All Data" still can.

## Look

Three record page properties: `size` is `short`, `standard` (default) or `tall`, the height of the file area (360, 480 or 640 px; the files scroll inside it, and the arrow keys move between them). Users can drag the corner of the preview to widen and heighten it (or focus it and use the arrow keys; double-click or Home resets); the choice is remembered in that browser. `theme` is `light` (default) or `dark`, and `accentColor` is a hex value such as `#b04a33` or `#0a7`. Text and line colours are derived so that text stays readable; an empty or invalid value uses the default. The shelf does not follow the org theme.

Images, PDFs and office documents show Salesforce's own preview. Text, audio, video and other files show a placeholder with the extension, and so does any preview that fails to load.

Setting it up, for people and agents: [the shelf recipe](shelf-recipe.md).
