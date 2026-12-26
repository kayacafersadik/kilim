# Kilim Shelf 1.0: record file shelf

Approved scope (2026-12-26 plan): folders, drag and drop, Salesforce-supported file types, tags and categories, search, type filter, preview and player, any object, light and dark. Out: folder permissions, ZIP listing, own Office viewer, graph view (1.1), external storage (2.0).

The points below were decided while building, without the author. They are proposals until confirmed.

## Data
Files stay in Salesforce Files. Two custom objects hold the shelf's own data:
- `Kilim_Folder__c`: name, record id, parent folder.
- `Kilim_File_Info__c`: record id, document id, folder, category, tags; one row per record and file (`Key__c`).

Deleting a folder moves its files and subfolders up one level. No file is ever deleted by the shelf.

## Security
- Every Apex call first checks the caller's access to the record (`UserRecordAccess`); writes need edit access.
- Files are read in user mode, so a user only sees files they may see. Writes accept only files linked to the record.
- The two Kilim objects are Private and the permission set grants nothing on them. Their rows are read and written in system mode by one inner class, after the access check, so they cannot be reached through the API or reports. Administrators with View All Data still can.

## Limits in 1.0
Up to 500 files and 200 folders per record; folders nest 3 deep.

## UI
Dense rows, hairline borders, small radius, pill-shaped tinted badges. Colours come from SLDS 2 global hooks with fallbacks, so dark themes follow. English strings in one module; Custom Labels and Turkish come later.

## Not yet verified
Whether video plays and seeks inside an LWC (the 0.1 spike is deployed; nobody has watched it). The player falls back to a blob (up to 50 MB) and then to Salesforce preview. PDF opens in Salesforce preview.
