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
