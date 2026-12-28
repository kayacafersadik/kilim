@IsTest
private class KilimShelfControllerTest {
    @TestSetup
    static void setup() {
        System.runAs(new User(Id = UserInfo.getUserId())) {
            assignShelf(UserInfo.getUserId());
        }
        Account account = new Account(Name = 'Sample Account');
        insert account;
        for (String title : new List<String>{ 'contract', 'demo' }) {
            insert new ContentVersion(
                Title = title,
                PathOnClient = title + '.txt',
                VersionData = Blob.valueOf('sample'),
                FirstPublishLocationId = account.Id
            );
        }
    }

    private static void assignShelf(Id userId) {
        PermissionSet shelf = [SELECT Id FROM PermissionSet WHERE Name = 'Kilim_Shelf'];
        List<PermissionSetAssignment> existing = [
            SELECT Id FROM PermissionSetAssignment
            WHERE AssigneeId = :userId AND PermissionSetId = :shelf.Id
        ];
        if (existing.isEmpty()) {
            insert new PermissionSetAssignment(AssigneeId = userId, PermissionSetId = shelf.Id);
        }
    }

    private static Id accountId() {
        return [SELECT Id FROM Account LIMIT 1].Id;
    }

    private static List<Id> documentIds() {
        List<Id> ids = new List<Id>();
        for (ContentDocument d : [SELECT Id FROM ContentDocument ORDER BY Title]) {
            ids.add(d.Id);
        }
        return ids;
    }

    private static KilimShelfController.FileRow fileNamed(Id recordId, String title) {
        for (KilimShelfController.FileRow row : KilimShelfController.getShelf(recordId).files) {
            if (row.title == title) {
                return row;
            }
        }
        return null;
    }

    private static void assertFails(String expected, Callable action) {
        try {
            action.call('run', null);
            Assert.fail('Expected: ' + expected);
        } catch (AuraHandledException e) {
            Assert.isTrue(e.getMessage().contains(expected), e.getMessage());
        }
    }

    @IsTest
    static void listsTheFilesOfTheRecord() {
        KilimShelfController.Shelf shelf = KilimShelfController.getShelf(accountId());
        Assert.areEqual(2, shelf.files.size(), 'both files');
        Assert.isTrue(shelf.canEdit, 'the owner can edit');
        Assert.areEqual(0, shelf.folders.size(), 'no folders yet');
    }

    @IsTest
    static void movesFilesIntoAFolderAndBack() {
        Id recordId = accountId();
        Id folderId = KilimShelfController.createFolder(recordId, ' Legal ', null);

        KilimShelfController.moveFiles(recordId, documentIds(), folderId);
        Assert.areEqual(folderId, fileNamed(recordId, 'demo').folderId, 'moved in');
        Assert.areEqual('Legal', KilimShelfController.getShelf(recordId).folders[0].name, 'trimmed');

        KilimShelfController.moveFiles(recordId, documentIds(), null);
        Assert.isNull(fileNamed(recordId, 'demo').folderId, 'moved out');
        Assert.areEqual(2, [SELECT COUNT() FROM Kilim_File_Info__c], 'one row per file');
    }

    @IsTest
    static void deletingAFolderMovesItsContentUp() {
        Id recordId = accountId();
        Id top = KilimShelfController.createFolder(recordId, 'Top', null);
        Id middle = KilimShelfController.createFolder(recordId, 'Middle', top);
        Id bottom = KilimShelfController.createFolder(recordId, 'Bottom', middle);
        KilimShelfController.moveFiles(recordId, documentIds(), middle);
        KilimShelfController.renameFolder(recordId, bottom, 'Lowest');

        KilimShelfController.deleteFolder(recordId, middle);

        Assert.areEqual(top, fileNamed(recordId, 'demo').folderId, 'files moved up');
        Kilim_Folder__c moved = [SELECT Name, Parent__c FROM Kilim_Folder__c WHERE Id = :bottom];
        Assert.areEqual(top, moved.Parent__c, 'subfolder moved up');
        Assert.areEqual('Lowest', moved.Name, 'renamed');
        Assert.areEqual(2, [SELECT COUNT() FROM ContentDocument], 'no file is deleted');
    }

    @IsTest
    static void storesCategoryAndTags() {
        Id recordId = accountId();
        Id documentId = documentIds()[0];
        KilimShelfController.setDetails(recordId, documentId, 'Contract', 'signed, Signed ,2026,');

        KilimShelfController.FileRow row = fileNamed(recordId, 'contract');
        Assert.areEqual('Contract', row.category, 'category');
        Assert.areEqual('signed, 2026', row.tags, 'tags deduplicated');

        KilimShelfController.setDetails(recordId, documentId, ' ', ' ');
        Assert.isNull(fileNamed(recordId, 'contract').tags, 'cleared');
    }

    @IsTest
    static void rejectsBadFolderRequests() {
        Id recordId = accountId();
        Id one = KilimShelfController.createFolder(recordId, '1', null);
        Id two = KilimShelfController.createFolder(recordId, '2', one);
        Id three = KilimShelfController.createFolder(recordId, '3', two);
        assertFails('nested', new CreateFolder(recordId, '4', three));
        assertFails('folder name', new CreateFolder(recordId, '  ', null));

        Account other = new Account(Name = 'Other');
        insert other;
        assertFails('not on this record', new CreateFolder(other.Id, 'x', one));
    }

    @IsTest
    static void rejectsAFileOfAnotherRecord() {
        Account other = new Account(Name = 'Other');
        insert other;
        try {
            KilimShelfController.moveFiles(other.Id, documentIds(), null);
            Assert.fail('a foreign file was accepted');
        } catch (AuraHandledException e) {
            Assert.isTrue(e.getMessage().contains('not attached'), e.getMessage());
        }
    }

    @IsTest
    static void rejectsAUserWithoutAccessToTheRecord() {
        Id recordId = accountId();
        User stranger = new User(
            ProfileId = [SELECT Id FROM Profile WHERE Name = 'Minimum Access - Salesforce'].Id,
            LastName = 'Stranger',
            Alias = 'strange',
            Email = 'stranger@example.com',
            Username = 'stranger.' + System.currentTimeMillis() + '@kilim.example.com',
            TimeZoneSidKey = 'Europe/Istanbul',
            LocaleSidKey = 'en_US',
            LanguageLocaleKey = 'en_US',
            EmailEncodingKey = 'UTF-8'
        );
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert stranger;
            assignShelf(stranger.Id);
        }
        System.runAs(stranger) {
            try {
                KilimShelfController.getShelf(recordId);
                Assert.fail('a stranger read the shelf');
            } catch (AuraHandledException e) {
                Assert.isTrue(e.getMessage().contains('access'), e.getMessage());
            }
        }
    }

    private class CreateFolder implements Callable {
        private Id recordId;
        private String name;
        private Id parentId;

        CreateFolder(Id recordId, String name, Id parentId) {
            this.recordId = recordId;
            this.name = name;
            this.parentId = parentId;
        }

        public Object call(String action, Map<String, Object> args) {
            return KilimShelfController.createFolder(recordId, name, parentId);
        }
    }

    @IsTest
    static void someoneWhoCanOnlyReadSeesNoEditing() {
        Profile profile = [SELECT Id FROM Profile WHERE Name = 'Minimum Access - Salesforce' LIMIT 1];
        User reader = new User(
            ProfileId = profile.Id,
            LastName = 'Reader',
            Alias = 'reader',
            Username = 'reader.' + System.currentTimeMillis() + '@kilim.example',
            Email = 'reader@kilim.example',
            TimeZoneSidKey = 'Europe/Istanbul',
            LocaleSidKey = 'en_US',
            LanguageLocaleKey = 'en_US',
            EmailEncodingKey = 'UTF-8'
        );
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert reader;
            assignShelf(reader.Id);
            PermissionSet readAccounts = new PermissionSet(Name = 'Kilim_Test_Read_Accounts', Label = 'Kilim test: read accounts');
            insert readAccounts;
            insert new ObjectPermissions(ParentId = readAccounts.Id, SobjectType = 'Account', PermissionsRead = true);
            insert new PermissionSetAssignment(AssigneeId = reader.Id, PermissionSetId = readAccounts.Id);
        }
        Id recordId = accountId();

        System.runAs(reader) {
            Assert.isFalse(KilimShelfController.getShelf(recordId).canEdit, 'A reader must not get editing controls');
            try {
                KilimShelfController.createFolder(recordId, 'Not allowed', null);
                Assert.fail('A reader created a folder');
            } catch (AuraHandledException e) {
                Assert.isTrue(e.getMessage().contains(Label.Kilim_NeedEdit), e.getMessage());
            }
        }
    }
}
