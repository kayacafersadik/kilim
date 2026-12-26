/**
 * Server side of the Kilim record file shelf. Files stay in Salesforce Files;
 * this class only reads them and keeps folder, category and tag information.
 * Every method first checks the caller's access to the record. Users get no permission
 * on the two Kilim objects, so their rows can only be reached through this class.
 */
public with sharing class KilimShelfController {
    @TestVisible private static final Integer MAX_DEPTH = 3;
    private static final Integer MAX_NAME = 80;
    private static final Integer MAX_FILES = 500;
    private static final Store STORE = new Store();
    private static final Integer MAX_TAGS = 255;

    public class Shelf {
        @AuraEnabled public Boolean canEdit;
        @AuraEnabled public Boolean truncated = false;
        @AuraEnabled public List<Folder> folders = new List<Folder>();
        @AuraEnabled public List<FileRow> files = new List<FileRow>();
    }

    public class Folder {
        @AuraEnabled public Id id;
        @AuraEnabled public String name;
        @AuraEnabled public Id parentId;
    }

    public class FileRow {
        @AuraEnabled public Id documentId;
        @AuraEnabled public Id versionId;
        @AuraEnabled public String title;
        @AuraEnabled public String extension;
        @AuraEnabled public Integer size;
        @AuraEnabled public Datetime modified;
        @AuraEnabled public String owner;
        @AuraEnabled public Id folderId;
        @AuraEnabled public String category;
        @AuraEnabled public String tags;
    }

    /**
     * @param recordId record whose files are shown
     * @return folders and up to 500 files of the record
     */
    @AuraEnabled(cacheable=true)
    public static Shelf getShelf(Id recordId) {
        Shelf shelf = new Shelf();
        shelf.canEdit = access(recordId, false);

        for (Kilim_Folder__c f : foldersOf(recordId).values()) {
            Folder folder = new Folder();
            folder.id = f.Id;
            folder.name = f.Name;
            folder.parentId = f.Parent__c;
            shelf.folders.add(folder);
        }

        Map<String, Kilim_File_Info__c> infoByDocument = new Map<String, Kilim_File_Info__c>();
        for (Kilim_File_Info__c info : STORE.infosOf(recordId)) {
            infoByDocument.put(info.Document_Id__c, info);
        }

        for (ContentDocumentLink link : [
            SELECT ContentDocumentId, ContentDocument.Title, ContentDocument.FileExtension,
                ContentDocument.ContentSize, ContentDocument.ContentModifiedDate,
                ContentDocument.LatestPublishedVersionId, ContentDocument.Owner.Name
            FROM ContentDocumentLink
            WHERE LinkedEntityId = :recordId
            WITH USER_MODE
            ORDER BY ContentDocument.ContentModifiedDate DESC
            LIMIT 501
        ]) {
            if (shelf.files.size() == MAX_FILES) {
                shelf.truncated = true;
                break;
            }
            FileRow row = new FileRow();
            row.documentId = link.ContentDocumentId;
            row.versionId = link.ContentDocument.LatestPublishedVersionId;
            row.title = link.ContentDocument.Title;
            row.extension = link.ContentDocument.FileExtension;
            row.size = link.ContentDocument.ContentSize;
            row.modified = link.ContentDocument.ContentModifiedDate;
            row.owner = link.ContentDocument.Owner.Name;
            Kilim_File_Info__c info = infoByDocument.get(String.valueOf(link.ContentDocumentId));
            if (info != null) {
                row.folderId = info.Folder__c;
                row.category = info.Category__c;
                row.tags = info.Tags__c;
            }
            shelf.files.add(row);
        }
        return shelf;
    }

    /**
     * @return id of the new folder
     */
    @AuraEnabled
    public static Id createFolder(Id recordId, String name, Id parentId) {
        access(recordId, true);
        Map<Id, Kilim_Folder__c> folders = foldersOf(recordId);
        if (folders.size() >= 200) {
            throw error('This record already has 200 folders.');
        }
        Integer depth = 1;
        Id current = parentId;
        while (current != null) {
            Kilim_Folder__c parent = require(folders, current);
            current = parent.Parent__c;
            depth++;
            if (depth > MAX_DEPTH) {
                throw error('Folders can be nested ' + MAX_DEPTH + ' deep.');
            }
        }
        Kilim_Folder__c folder = new Kilim_Folder__c(
            Name = cleanName(name),
            Record_Id__c = recordId,
            Parent__c = parentId
        );
        STORE.add(folder);
        return folder.Id;
    }

    @AuraEnabled
    public static void renameFolder(Id recordId, Id folderId, String name) {
        access(recordId, true);
        require(foldersOf(recordId), folderId);
        STORE.change(new List<SObject>{ new Kilim_Folder__c(Id = folderId, Name = cleanName(name)) });
    }

    /** Deletes a folder; its files and subfolders move one level up. No file is deleted. */
    @AuraEnabled
    public static void deleteFolder(Id recordId, Id folderId) {
        access(recordId, true);
        Map<Id, Kilim_Folder__c> folders = foldersOf(recordId);
        Id parentId = require(folders, folderId).Parent__c;

        List<Kilim_Folder__c> children = new List<Kilim_Folder__c>();
        for (Kilim_Folder__c f : folders.values()) {
            if (f.Parent__c == folderId) {
                children.add(new Kilim_Folder__c(Id = f.Id, Parent__c = parentId));
            }
        }
        List<Kilim_File_Info__c> infos = STORE.infosIn(folderId);
        for (Kilim_File_Info__c info : infos) {
            info.Folder__c = parentId;
        }
        STORE.change(children);
        STORE.change(infos);
        STORE.remove(new Kilim_Folder__c(Id = folderId));
    }

    /** Puts files into a folder; a null folder means the top level. */
    @AuraEnabled
    public static void moveFiles(Id recordId, List<Id> documentIds, Id folderId) {
        access(recordId, true);
        if (folderId != null) {
            require(foldersOf(recordId), folderId);
        }
        List<Kilim_File_Info__c> infos = new List<Kilim_File_Info__c>();
        for (Id documentId : linked(recordId, documentIds)) {
            Kilim_File_Info__c info = infoFor(recordId, documentId);
            info.Folder__c = folderId;
            infos.add(info);
        }
        STORE.save(infos);
    }

    @AuraEnabled
    public static void setDetails(Id recordId, Id documentId, String category, String tags) {
        access(recordId, true);
        linked(recordId, new List<Id>{ documentId });
        Kilim_File_Info__c info = infoFor(recordId, documentId);
        info.Category__c = String.isBlank(category) ? null : category.trim().left(MAX_NAME);
        info.Tags__c = cleanTags(tags);
        STORE.save(new List<Kilim_File_Info__c>{ info });
    }

    @TestVisible
    private static String cleanTags(String tags) {
        if (String.isBlank(tags)) {
            return null;
        }
        Map<String, String> unique = new Map<String, String>();
        for (String tag : tags.split(',')) {
            String value = tag.trim();
            if (value != '' && !unique.containsKey(value.toLowerCase())) {
                unique.put(value.toLowerCase(), value);
            }
        }
        String joined = String.join(unique.values(), ', ');
        if (joined.length() > MAX_TAGS) {
            throw error('Tags are limited to ' + MAX_TAGS + ' characters.');
        }
        return joined == '' ? null : joined;
    }

    private static Boolean access(Id recordId, Boolean needEdit) {
        List<UserRecordAccess> rows = recordId == null
            ? new List<UserRecordAccess>()
            : [
                SELECT RecordId, HasReadAccess, HasEditAccess
                FROM UserRecordAccess
                WHERE UserId = :UserInfo.getUserId() AND RecordId = :recordId
            ];
        if (rows.isEmpty() || !rows[0].HasReadAccess) {
            throw error('You do not have access to this record.');
        }
        if (needEdit && !rows[0].HasEditAccess) {
            throw error('You need edit access to this record to change its shelf.');
        }
        return rows[0].HasEditAccess;
    }

    private static Map<Id, Kilim_Folder__c> foldersOf(Id recordId) {
        return new Map<Id, Kilim_Folder__c>(STORE.foldersOf(recordId));
    }

    private static Kilim_Folder__c require(Map<Id, Kilim_Folder__c> folders, Id folderId) {
        Kilim_Folder__c folder = folders.get(folderId);
        if (folder == null) {
            throw error('That folder is not on this record.');
        }
        return folder;
    }

    private static Set<Id> linked(Id recordId, List<Id> documentIds) {
        Set<Id> found = new Set<Id>();
        for (ContentDocumentLink link : [
            SELECT ContentDocumentId
            FROM ContentDocumentLink
            WHERE LinkedEntityId = :recordId AND ContentDocumentId IN :documentIds
            WITH USER_MODE
        ]) {
            found.add(link.ContentDocumentId);
        }
        if (documentIds == null || found.size() != new Set<Id>(documentIds).size()) {
            throw error('A file is not attached to this record.');
        }
        return found;
    }

    private static Kilim_File_Info__c infoFor(Id recordId, Id documentId) {
        return new Kilim_File_Info__c(
            Name = documentId,
            Key__c = recordId + ':' + documentId,
            Record_Id__c = recordId,
            Document_Id__c = documentId
        );
    }

    private static String cleanName(String name) {
        if (String.isBlank(name)) {
            throw error('Enter a folder name.');
        }
        return name.trim().left(MAX_NAME);
    }

    private static AuraHandledException error(String message) {
        AuraHandledException e = new AuraHandledException(message);
        e.setMessage(message);
        return e;
    }

    /**
     * The only access to the Kilim objects. It runs in system mode without sharing,
     * so every caller must have passed access() for the record first.
     */
    @SuppressWarnings('PMD.ApexCRUDViolation')
    private without sharing class Store {
        List<Kilim_Folder__c> foldersOf(Id recordId) {
            return [
                SELECT Id, Name, Parent__c
                FROM Kilim_Folder__c
                WHERE Record_Id__c = :String.valueOf(recordId)
                ORDER BY Name
                LIMIT 200
            ];
        }

        List<Kilim_File_Info__c> infosOf(Id recordId) {
            return [
                SELECT Document_Id__c, Folder__c, Category__c, Tags__c
                FROM Kilim_File_Info__c
                WHERE Record_Id__c = :String.valueOf(recordId)
            ];
        }

        List<Kilim_File_Info__c> infosIn(Id folderId) {
            return [SELECT Id FROM Kilim_File_Info__c WHERE Folder__c = :folderId];
        }

        void add(SObject row) {
            insert row;
        }

        void change(List<SObject> rows) {
            update rows;
        }

        void remove(SObject row) {
            delete row;
        }

        void save(List<Kilim_File_Info__c> infos) {
            upsert infos Key__c;
        }
    }
}
