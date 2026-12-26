@IsTest
private class KilimPlayerControllerTest {
    @TestSetup
    static void setup() {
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

    private static Id accountId() {
        return [SELECT Id FROM Account LIMIT 1].Id;
    }

    @IsTest
    static void returnsTheFilesOfTheRecord() {
        KilimPlayerController.Playlist playlist = KilimPlayerController.getFiles(accountId());

        Set<String> titles = new Set<String>();
        for (KilimPlayerController.FileRow row : playlist.files) {
            titles.add(row.title);
            Assert.areEqual('txt', row.extension);
            Assert.isNotNull(row.versionId);
            Assert.isNotNull(row.documentId);
        }
        Assert.areEqual(new Set<String>{ 'contract', 'demo' }, titles);
        Assert.isFalse(playlist.truncated);
    }

    @IsTest
    static void keepsOnlyTheNewestFilesUpToTheLimit() {
        KilimPlayerController.maxFiles = 1;

        KilimPlayerController.Playlist playlist = KilimPlayerController.getFiles(accountId());

        Assert.areEqual(1, playlist.files.size());
        Assert.isTrue(playlist.truncated);
    }

    @IsTest
    static void listsTheMostRecentlyChangedFileFirst() {
        // Inserted newest first, so insertion order cannot pass for the date order.
        for (String title : new List<String>{ 'newer', 'older' }) {
            insert new ContentVersion(
                Title = title,
                PathOnClient = title + '.txt',
                VersionData = Blob.valueOf('sample'),
                FirstPublishLocationId = accountId(),
                ContentModifiedDate = Datetime.now().addDays(title == 'newer' ? -10 : -20)
            );
        }

        List<String> titles = new List<String>();
        for (KilimPlayerController.FileRow row : KilimPlayerController.getFiles(accountId()).files) {
            titles.add(row.title);
        }

        String dates = JSON.serialize([SELECT Title, ContentModifiedDate FROM ContentDocument]);
        Assert.areEqual(4, titles.size(), dates);
        Assert.areEqual('newer', titles[2], dates);
        Assert.areEqual('older', titles[3], dates);
    }

    @IsTest
    static void rejectsAUserWithoutAccessToTheRecord() {
        Id recordId = accountId();
        User stranger = new User(
            ProfileId = [SELECT Id FROM Profile WHERE Name = 'Minimum Access - Salesforce'].Id,
            LastName = 'Stranger',
            Alias = 'strange',
            Email = 'stranger@example.com',
            Username = 'player.' + System.currentTimeMillis() + '@kilim.example.com',
            TimeZoneSidKey = 'Europe/Istanbul',
            LocaleSidKey = 'en_US',
            LanguageLocaleKey = 'en_US',
            EmailEncodingKey = 'UTF-8'
        );
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert stranger;
        }
        System.runAs(stranger) {
            try {
                KilimPlayerController.getFiles(recordId);
                Assert.fail('a stranger listed the files');
            } catch (AuraHandledException e) {
                Assert.isTrue(e.getMessage().contains('access'), e.getMessage());
            }
        }
    }
}
