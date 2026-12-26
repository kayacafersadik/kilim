/**
 * Read-only list of a record's files for the Kilim player. Files stay in Salesforce Files.
 */
public with sharing class KilimPlayerController {
    @TestVisible private static Integer maxFiles = 200;

    public class Playlist {
        @AuraEnabled public Boolean truncated = false;
        @AuraEnabled public List<FileRow> files = new List<FileRow>();
    }

    public class FileRow {
        @AuraEnabled public Id documentId;
        @AuraEnabled public Id versionId;
        @AuraEnabled public String title;
        @AuraEnabled public String extension;
        @AuraEnabled public Integer size;
    }

    /**
     * @param recordId record whose files are listed
     * @return the most recently changed files of the record
     */
    @AuraEnabled(cacheable=true)
    public static Playlist getFiles(Id recordId) {
        requireRead(recordId);
        Integer queryLimit = maxFiles + 1;
        Playlist playlist = new Playlist();
        for (ContentDocumentLink link : [
            SELECT ContentDocumentId, ContentDocument.Title, ContentDocument.FileExtension,
                ContentDocument.ContentSize, ContentDocument.LatestPublishedVersionId
            FROM ContentDocumentLink
            WHERE LinkedEntityId = :recordId
            WITH USER_MODE
            ORDER BY ContentDocument.ContentModifiedDate DESC
            LIMIT :queryLimit
        ]) {
            if (playlist.files.size() == maxFiles) {
                playlist.truncated = true;
                break;
            }
            FileRow row = new FileRow();
            row.documentId = link.ContentDocumentId;
            row.versionId = link.ContentDocument.LatestPublishedVersionId;
            row.title = link.ContentDocument.Title;
            row.extension = link.ContentDocument.FileExtension;
            row.size = link.ContentDocument.ContentSize;
            playlist.files.add(row);
        }
        return playlist;
    }

    private static void requireRead(Id recordId) {
        List<UserRecordAccess> rows = recordId == null
            ? new List<UserRecordAccess>()
            : [
                SELECT RecordId, HasReadAccess
                FROM UserRecordAccess
                WHERE UserId = :UserInfo.getUserId() AND RecordId = :recordId
            ];
        if (rows.isEmpty() || !rows[0].HasReadAccess) {
            AuraHandledException e = new AuraHandledException('You do not have access to this record.');
            e.setMessage('You do not have access to this record.');
            throw e;
        }
    }
}
