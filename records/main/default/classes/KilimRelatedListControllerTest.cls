@IsTest
private class KilimRelatedListControllerTest {
    private static final List<String> CONTACT_FIELDS = new List<String>{
        'LastName', 'email', 'Birthdate', 'LeadSource', 'Description', 'AccountId', 'CreatedDate', 'Name'
    };

    @TestSetup
    static void setup() {
        Account account = new Account(Name = 'Sample Account');
        Account other = new Account(Name = 'Other Account');
        insert new List<Account>{ account, other };
        insert new List<Contact>{
            new Contact(LastName = 'Ada', AccountId = account.Id, Email = 'ada@example.com', LeadSource = 'Web'),
            new Contact(LastName = 'Bora', AccountId = account.Id),
            new Contact(LastName = 'Elsewhere', AccountId = other.Id)
        };
        insert new Opportunity(Name = 'Deal', AccountId = account.Id, StageName = 'Prospecting', CloseDate = Date.today());
    }

    private static Id accountId() {
        return [SELECT Id FROM Account WHERE Name = 'Sample Account'].Id;
    }

    private static Contact contactNamed(String lastName) {
        return [
            SELECT Id, LastName, FirstName, Email, Birthdate, LeadSource, Description, AccountId
            FROM Contact
            WHERE LastName = :lastName
        ];
    }

    private static KilimRelatedListController.Listing contacts(List<String> fields, Integer maxRows) {
        return KilimRelatedListController.getList(accountId(), 'contact', 'accountid', fields, maxRows);
    }

    private static Map<String, KilimRelatedListController.Column> columnsOf(KilimRelatedListController.Listing listing) {
        Map<String, KilimRelatedListController.Column> columns = new Map<String, KilimRelatedListController.Column>();
        for (KilimRelatedListController.Column column : listing.columns) {
            columns.put(column.key, column);
        }
        return columns;
    }

    private static Map<String, Object> rowNamed(KilimRelatedListController.Listing listing, String lastName) {
        for (Map<String, Object> row : listing.rows) {
            if (row.get('LastName') == lastName) {
                return row;
            }
        }
        return null;
    }

    private static Map<String, Object> change(Id id, Map<String, Object> values) {
        return new Map<String, Object>{ 'id' => id, 'values' => values };
    }

    private static List<KilimRelatedListController.Result> save(List<Map<String, Object>> changes) {
        return KilimRelatedListController.saveRows(accountId(), 'Contact', 'AccountId', JSON.serialize(changes));
    }

    private static void assertListFails(String expected, String childObject, String relationshipField, List<String> fields) {
        try {
            KilimRelatedListController.getList(accountId(), childObject, relationshipField, fields, 10);
            Assert.fail('Expected: ' + expected);
        } catch (AuraHandledException e) {
            Assert.isTrue(e.getMessage().contains(expected), e.getMessage());
        }
    }

    @IsTest
    static void listsOnlyTheChildrenOfTheRecord() {
        KilimRelatedListController.Listing listing = contacts(CONTACT_FIELDS, 10);

        Assert.areEqual(2, listing.rows.size(), 'children only');
        Assert.areEqual('Contacts', listing.label, 'plural label');
        Assert.isTrue(listing.canEdit, 'admin can edit');
        Assert.isFalse(listing.truncated, 'all shown');
        Map<String, Object> ada = rowNamed(listing, 'Ada');
        Assert.areEqual(contactNamed('Ada').Id, ada.get('id'), 'id');
        Assert.areEqual('ada@example.com', ada.get('Email'), 'value under the API name');
        Assert.areEqual('Sample Account', ada.get('AccountId'), 'a lookup shows the related name');
    }

    @IsTest
    static void describesTheColumns() {
        Map<String, KilimRelatedListController.Column> columns = columnsOf(contacts(CONTACT_FIELDS, 10));

        Assert.areEqual('text', columns.get('Email').type, 'email');
        Assert.isTrue(columns.get('Email').email, 'an email field says so');
        Assert.isFalse(columns.get('Description').email, 'no other field does');
        Assert.areEqual('date', columns.get('Birthdate').type, 'date');
        Assert.areEqual('picklist', columns.get('LeadSource').type, 'picklist');
        Assert.areEqual('datetime', columns.get('CreatedDate').type, 'datetime');
        Assert.areEqual('Email', columns.get('Email').label, 'field label');
        Assert.isTrue(columns.get('Description').multiline, 'long text');
        Assert.isTrue(columns.get('LeadSource').editable, 'picklist is editable');
        Assert.isFalse(columns.get('LeadSource').options.isEmpty(), 'options');
        Assert.isFalse(columns.get('AccountId').editable, 'lookup');
        Assert.isFalse(columns.get('CreatedDate').editable, 'not updateable');
        Assert.isFalse(columns.get('Name').editable, 'compound name');
    }

    @IsTest
    static void describesNumbers() {
        KilimRelatedListController.Listing opportunities = KilimRelatedListController.getList(
            accountId(), 'Opportunity', 'AccountId', new List<String>{ 'Amount', 'Probability', 'TotalOpportunityQuantity' }, null
        );
        KilimRelatedListController.Listing accounts = KilimRelatedListController.getList(
            accountId(), 'Account', 'ParentId', new List<String>{ 'NumberOfEmployees', 'Website', 'OwnerId' }, null
        );

        for (KilimRelatedListController.Column column : opportunities.columns) {
            Assert.areEqual('number', column.type, column.key);
            Assert.isTrue(column.editable, column.key);
        }
        Assert.areEqual('number', columnsOf(accounts).get('NumberOfEmployees').type, 'integer');
        Assert.areEqual('text', columnsOf(accounts).get('Website').type, 'url');
    }

    @IsTest
    static void listsAndSavesACheckbox() {
        Id dealId = [SELECT Id FROM Opportunity].Id;
        KilimRelatedListController.Listing listing = KilimRelatedListController.getList(
            accountId(), 'Opportunity', 'AccountId', new List<String>{ 'IsPrivate' }, 10
        );
        Assert.areEqual('checkbox', listing.columns[0].type, 'boolean');
        Assert.isTrue(listing.columns[0].editable, 'editable');
        Assert.areEqual(false, listing.rows[0].get('IsPrivate'), 'value');

        KilimRelatedListController.Result result = KilimRelatedListController.saveRows(
            accountId(), 'Opportunity', 'AccountId',
            JSON.serialize(new List<Object>{ change(dealId, new Map<String, Object>{ 'IsPrivate' => true }) })
        )[0];

        Assert.isTrue(result.success, '' + result.message);
        Assert.isTrue([SELECT IsPrivate FROM Opportunity].IsPrivate, 'saved');
        for (Object value : new List<Object>{ 'maybe', null }) {
            Assert.isFalse(KilimRelatedListController.saveRows(
                accountId(), 'Opportunity', 'AccountId',
                JSON.serialize(new List<Object>{ change(dealId, new Map<String, Object>{ 'IsPrivate' => value }) })
            )[0].success, 'not a boolean: ' + value);
        }
    }

    @IsTest
    static void showsTheNameFieldWhenNoFieldIsAsked() {
        KilimRelatedListController.Listing listing = contacts(new List<String>{ ' ', '' }, 10);
        Assert.areEqual(1, listing.columns.size(), 'one column');
        Assert.areEqual('Name', listing.columns[0].key, 'the name field');
    }

    @IsTest
    static void capsTheRows() {
        Id recordId = accountId();
        List<Contact> many = new List<Contact>();
        for (Integer i = 0; i < 200; i++) {
            many.add(new Contact(LastName = 'Bulk ' + i, AccountId = recordId));
        }
        insert many;

        KilimRelatedListController.Listing all = contacts(new List<String>{ 'LastName' }, 1000);
        Assert.areEqual(200, all.rows.size(), 'capped at 200');
        Assert.isTrue(all.truncated, 'says there are more');
        Assert.areEqual(3, contacts(new List<String>{ 'LastName' }, 3).rows.size(), 'asked for 3');
        Assert.areEqual(50, contacts(new List<String>{ 'LastName' }, null).rows.size(), 'default');
    }

    @IsTest
    static void rejectsNamesThatDescribeDoesNotKnow() {
        List<String> fields = new List<String>{ 'LastName' };
        assertListFails('not an object', 'Contact WHERE Id != null', 'AccountId', fields);
        assertListFails('not an object', null, 'AccountId', fields);
        assertListFails('no field', 'Contact', 'AccountId', new List<String>{ 'LastName FROM User' });
        assertListFails('no field', 'Contact', 'AccountId', new List<String>{ 'Account.Name' });
        assertListFails('not a lookup', 'Contact', 'LastName', fields);
        assertListFails('not a lookup', 'Contact', 'OwnerId', fields);
        assertListFails('not a lookup', 'Contact', null, fields);
        assertListFails('cannot be shown', 'Contact', 'AccountId', new List<String>{ 'MailingAddress' });
    }

    @IsTest
    static void savesEachTypeOfValue() {
        Contact ada = contactNamed('Ada');
        List<KilimRelatedListController.Result> results = save(new List<Map<String, Object>>{
            change(ada.Id, new Map<String, Object>{
                'FirstName' => 'Lovelace', 'Birthdate' => '1990-12-10',
                'LeadSource' => 'Other', 'Description' => 'line one\nline two', 'Email' => ''
            })
        });

        Assert.isTrue(results[0].success, '' + results[0].message);
        Assert.areEqual(ada.Id, results[0].id, 'row id');
        Contact saved = contactNamed('Ada');
        Assert.areEqual(Date.newInstance(1990, 12, 10), saved.Birthdate, 'date');
        Assert.areEqual('Other', saved.LeadSource, 'picklist');
        Assert.areEqual('line one\nline two', saved.Description, 'long text');
        Assert.isNull(saved.Email, 'cleared');
    }

    @IsTest
    static void savesNumbers() {
        Id recordId = accountId();
        Opportunity deal = [SELECT Id FROM Opportunity];
        Account child = new Account(Name = 'Child', ParentId = recordId);
        insert child;

        KilimRelatedListController.saveRows(recordId, 'Opportunity', 'AccountId', JSON.serialize(new List<Object>{
            change(deal.Id, new Map<String, Object>{ 'Amount' => 12.5, 'Probability' => '40' })
        }));
        List<KilimRelatedListController.Result> results = KilimRelatedListController.saveRows(
            recordId, 'Account', 'ParentId',
            JSON.serialize(new List<Object>{ change(child.Id, new Map<String, Object>{ 'NumberOfEmployees' => 7 }) })
        );

        Assert.isTrue(results[0].success, '' + results[0].message);
        deal = [SELECT Amount, Probability FROM Opportunity WHERE Id = :deal.Id];
        Assert.areEqual(12.5, deal.Amount, 'currency');
        Assert.areEqual(40, deal.Probability, 'percent');
        Assert.areEqual(7, [SELECT NumberOfEmployees FROM Account WHERE Id = :child.Id].NumberOfEmployees, 'integer');
    }

    @IsTest
    static void keepsTheGoodRowsWhenOneFails() {
        Id good = contactNamed('Ada').Id;
        Id bad = contactNamed('Bora').Id;

        List<KilimRelatedListController.Result> results = save(new List<Map<String, Object>>{
            change(good, new Map<String, Object>{ 'FirstName' => 'Saved' }),
            change(bad, new Map<String, Object>{ 'Email' => 'not an address' })
        });

        Assert.areEqual(2, results.size(), 'one result per row');
        Assert.isTrue(results[0].success, '' + results[0].message);
        Assert.isFalse(results[1].success, 'the platform refuses the address');
        Assert.isTrue(String.isNotBlank(results[1].message), 'the platform message');
        Assert.areEqual('Saved', contactNamed('Ada').FirstName, 'partial success');
    }

    @IsTest
    static void refusesARowThatIsNotAChild() {
        Id elsewhere = contactNamed('Elsewhere').Id;
        Map<String, Object> values = new Map<String, Object>{ 'FirstName' => 'Changed' };

        List<KilimRelatedListController.Result> results = save(new List<Map<String, Object>>{
            change(elsewhere, values),
            change(accountId(), values),
            new Map<String, Object>{ 'id' => 'nonsense', 'values' => values }
        });

        Assert.areEqual(3, results.size(), 'one result per row');
        for (KilimRelatedListController.Result result : results) {
            Assert.isFalse(result.success, result.id);
            Assert.isTrue(result.message.contains('not in this list'), '' + result.message);
        }
        Assert.isNull(contactNamed('Elsewhere').FirstName, 'untouched');
    }

    @IsTest
    static void refusesValuesAndFieldsItCannotUse() {
        Id id = contactNamed('Ada').Id;
        List<Map<String, Object>> attempts = new List<Map<String, Object>>{
            new Map<String, Object>{ 'Birthdate' => '2026-13-45' },
            new Map<String, Object>{ 'Birthdate' => 'tomorrow' },
            new Map<String, Object>{ 'AccountId' => null },
            new Map<String, Object>{ 'CreatedDate' => '2026-01-01' },
            new Map<String, Object>{ 'NoSuchField__c' => 'x' }
        };
        for (Map<String, Object> values : attempts) {
            KilimRelatedListController.Result result = save(new List<Map<String, Object>>{ change(id, values) })[0];
            Assert.isFalse(result.success, JSON.serialize(values));
            Assert.isTrue(String.isNotBlank(result.message), JSON.serialize(values));
        }

        Account child = new Account(Name = 'Child', ParentId = accountId());
        insert child;
        for (Object value : new List<Object>{ 1.5, 'many', 3000000000L }) {
            KilimRelatedListController.Result result = KilimRelatedListController.saveRows(
                accountId(), 'Account', 'ParentId',
                JSON.serialize(new List<Object>{ change(child.Id, new Map<String, Object>{ 'NumberOfEmployees' => value }) })
            )[0];
            Assert.isFalse(result.success, String.valueOf(value));
        }
        Assert.areEqual(accountId(), contactNamed('Ada').AccountId, 'still a child');
    }

    @IsTest
    static void rejectsAnUnreadableRequest() {
        for (String json : new List<String>{ 'nonsense', '{}', '[1]', null }) {
            try {
                KilimRelatedListController.saveRows(accountId(), 'Contact', 'AccountId', json);
                Assert.fail('accepted ' + json);
            } catch (AuraHandledException e) {
                Assert.isTrue(e.getMessage().contains('could not be read'), e.getMessage());
            }
        }
    }

    @IsTest
    static void showsAReaderTheListReadOnly() {
        Id recordId = accountId();
        Id contactId = contactNamed('Ada').Id;
        User reader = new User(
            ProfileId = [SELECT Id FROM Profile WHERE Name = 'Minimum Access - Salesforce'].Id,
            LastName = 'Reader',
            Alias = 'reader',
            Email = 'reader@example.com',
            Username = 'reader.' + System.currentTimeMillis() + '@kilim.example.com',
            TimeZoneSidKey = 'Europe/Istanbul',
            LocaleSidKey = 'en_US',
            LanguageLocaleKey = 'en_US',
            EmailEncodingKey = 'UTF-8'
        );
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert reader;
            PermissionSet read = new PermissionSet(Name = 'Kilim_Test_Read', Label = 'Kilim test read');
            insert read;
            List<ObjectPermissions> permissions = new List<ObjectPermissions>();
            for (String name : new List<String>{ 'Account', 'Contact' }) {
                permissions.add(new ObjectPermissions(
                    ParentId = read.Id, SobjectType = name, PermissionsRead = true, PermissionsViewAllRecords = true
                ));
            }
            insert permissions;
            insert new FieldPermissions(
                ParentId = read.Id, SobjectType = 'Contact', Field = 'Contact.AccountId', PermissionsRead = true
            );
            insert new PermissionSetAssignment(AssigneeId = reader.Id, PermissionSetId = read.Id);
        }

        System.runAs(reader) {
            KilimRelatedListController.Listing listing = KilimRelatedListController.getList(
                recordId, 'Contact', 'AccountId', new List<String>{ 'LastName', 'Department' }, 10
            );
            Assert.isFalse(listing.canEdit, 'no edit permission');
            Assert.areEqual(2, listing.rows.size(), 'still listed');
            for (KilimRelatedListController.Column column : listing.columns) {
                Assert.isFalse(column.editable, column.key);
            }
            Assert.isFalse(columnsOf(listing).containsKey('Department'), 'a field the user cannot read is left out');
            try {
                KilimRelatedListController.saveRows(recordId, 'Contact', 'AccountId', JSON.serialize(new List<Object>{
                    change(contactId, new Map<String, Object>{ 'LastName' => 'Changed' })
                }));
                Assert.fail('a reader saved');
            } catch (AuraHandledException e) {
                Assert.isTrue(e.getMessage().contains('cannot edit'), e.getMessage());
            }
            assertListFails('not an object', 'Opportunity', 'AccountId', new List<String>{ 'Name' });
        }
    }

    private static Map<String, Object> removal(Id id) {
        return new Map<String, Object>{ 'id' => id, 'delete' => true };
    }

    @IsTest
    static void deletesAChildIntoTheRecycleBin() {
        Id ada = contactNamed('Ada').Id;
        Assert.isTrue(contacts(CONTACT_FIELDS, 10).canDelete, 'admin');

        List<KilimRelatedListController.Result> results = save(new List<Map<String, Object>>{
            removal(ada), change(contactNamed('Bora').Id, new Map<String, Object>{ 'FirstName' => 'Changed' })
        });

        Assert.isTrue(results[0].success, '' + results[0].message);
        Assert.areEqual(ada, results[0].id, 'results keep the order of the request');
        Assert.isTrue(results[1].success, '' + results[1].message);
        Assert.isTrue([SELECT IsDeleted FROM Contact WHERE Id = :ada ALL ROWS].IsDeleted, 'in the Recycle Bin');
        Assert.areEqual('Changed', contactNamed('Bora').FirstName);
    }

    @IsTest
    static void doesNotDeleteARowThatIsNotAChild() {
        Id elsewhere = contactNamed('Elsewhere').Id;
        Id ada = contactNamed('Ada').Id;

        List<KilimRelatedListController.Result> results = save(new List<Map<String, Object>>{
            removal(elsewhere), removal(accountId()), removal(ada)
        });

        Assert.isFalse(results[0].success);
        Assert.isTrue(results[0].message.contains('not in this list'), results[0].message);
        Assert.isFalse(results[1].success);
        Assert.isTrue(results[2].success, 'the others are still deleted');
        Assert.areEqual(1, [SELECT COUNT() FROM Contact WHERE Id = :elsewhere], 'untouched');
        Assert.areEqual(2, [SELECT COUNT() FROM Account], 'untouched');
    }

    @IsTest
    static void keepsGoingWhenTheOrgRefusesADelete() {
        Account parent = [SELECT Id FROM Account WHERE Name = 'Other Account'];
        Contact kept = contactNamed('Elsewhere');
        insert new Case(AccountId = parent.Id, ContactId = kept.Id);
        Contact free = new Contact(LastName = 'Free', AccountId = parent.Id);
        insert free;

        List<KilimRelatedListController.Result> results = KilimRelatedListController.saveRows(
            parent.Id, 'Contact', 'AccountId',
            JSON.serialize(new List<Object>{ removal(kept.Id), removal(free.Id) })
        );

        Assert.isFalse(results[0].success, 'a contact with a case cannot be deleted');
        Assert.isTrue(String.isNotBlank(results[0].message));
        Assert.isTrue(results[1].success, '' + results[1].message);
    }

    @IsTest
    static void refusesADeleteWithoutThePermission() {
        Id recordId = accountId();
        Id contactId = contactNamed('Ada').Id;
        User editor = new User(
            ProfileId = [SELECT Id FROM Profile WHERE Name = 'Minimum Access - Salesforce'].Id,
            LastName = 'Editor',
            Alias = 'editor',
            Email = 'editor@example.com',
            Username = 'editor.' + System.currentTimeMillis() + '@kilim.example.com',
            TimeZoneSidKey = 'Europe/Istanbul',
            LocaleSidKey = 'en_US',
            LanguageLocaleKey = 'en_US',
            EmailEncodingKey = 'UTF-8'
        );
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert editor;
            PermissionSet edit = new PermissionSet(Name = 'Kilim_Test_Edit', Label = 'Kilim test edit');
            insert edit;
            insert new List<ObjectPermissions>{
                new ObjectPermissions(
                    ParentId = edit.Id, SobjectType = 'Account', PermissionsRead = true,
                    PermissionsViewAllRecords = true
                ),
                new ObjectPermissions(
                    ParentId = edit.Id, SobjectType = 'Contact', PermissionsRead = true, PermissionsEdit = true,
                    PermissionsViewAllRecords = true
                )
            };
            insert new FieldPermissions(
                ParentId = edit.Id, SobjectType = 'Contact', Field = 'Contact.AccountId', PermissionsRead = true
            );
            insert new PermissionSetAssignment(AssigneeId = editor.Id, PermissionSetId = edit.Id);
        }

        System.runAs(editor) {
            KilimRelatedListController.Listing listing = KilimRelatedListController.getList(
                recordId, 'Contact', 'AccountId', new List<String>{ 'LastName' }, 10
            );
            Assert.isFalse(listing.canDelete);
            Assert.isFalse(listing.canCreate, 'no create permission');
            KilimRelatedListController.Result result = KilimRelatedListController.saveRows(
                recordId, 'Contact', 'AccountId', JSON.serialize(new List<Object>{ removal(contactId) })
            )[0];
            Assert.isFalse(result.success);
            Assert.isTrue(result.message.contains('cannot delete'), result.message);
            result = KilimRelatedListController.saveRows(
                recordId, 'Contact', 'AccountId',
                JSON.serialize(new List<Object>{ addition('new-1', new Map<String, Object>{ 'LastName' => 'Cem' }) })
            )[0];
            Assert.isFalse(result.success);
            Assert.isTrue(result.message.contains('cannot create'), result.message);
        }
        Assert.areEqual(1, [SELECT COUNT() FROM Contact WHERE Id = :contactId], 'still there');
    }

    private static Map<String, Object> addition(String key, Map<String, Object> values) {
        return new Map<String, Object>{ 'key' => key, 'values' => values };
    }

    @IsTest
    static void saysWhatANewRowNeeds() {
        KilimRelatedListController.Listing listing = contacts(new List<String>{ 'LastName', 'Email', 'CreatedDate' }, 10);
        Assert.isTrue(listing.canCreate);
        Assert.isNull(listing.addBlockedBy);
        Assert.isTrue(columnsOf(listing).get('LastName').required);
        Assert.isTrue(columnsOf(listing).get('LastName').createable);
        Assert.isFalse(columnsOf(listing).get('Email').required);
        Assert.isFalse(columnsOf(listing).get('CreatedDate').createable);
        Assert.areEqual(0, listing.requiredColumns.size(), 'the required field is listed');

        listing = contacts(new List<String>{ 'Email' }, 10);
        Assert.areEqual(1, listing.requiredColumns.size());
        Assert.areEqual('LastName', listing.requiredColumns[0].key);
        Assert.isTrue(listing.requiredColumns[0].createable);
    }

    @IsTest
    static void blocksAddingWhenARequiredFieldCannotBeEdited() {
        insert new ContentVersion(Title = 'Note', PathOnClient = 'note.txt', VersionData = Blob.valueOf('note'));
        Id document = [SELECT ContentDocumentId FROM ContentVersion WHERE Title = 'Note'].ContentDocumentId;
        // LinkedEntityId is required and points to many objects, so there is no search to offer for it.
        KilimRelatedListController.Listing listing = KilimRelatedListController.getList(
            document, 'ContentDocumentLink', 'ContentDocumentId', new List<String>{ 'ShareType' }, 10
        );
        Assert.isFalse(listing.canCreate);
        Assert.areEqual(Schema.ContentDocumentLink.LinkedEntityId.getDescribe().getLabel(), listing.addBlockedBy);
    }

    @IsTest
    static void createsAChildUnderTheRecord() {
        Id ada = contactNamed('Ada').Id;
        List<KilimRelatedListController.Result> results = save(new List<Map<String, Object>>{
            addition('new-1', new Map<String, Object>{ 'LastName' => 'Cem', 'Birthdate' => '1990-05-04' }),
            addition('new-2', new Map<String, Object>{ 'FirstName' => 'No last name' }),
            removal(ada),
            addition('new-3', new Map<String, Object>{ 'LastName' => 'Moved', 'AccountId' => null })
        });

        Assert.areEqual('new-1', results[0].key);
        Assert.isTrue(results[0].success, '' + results[0].message);
        Contact cem = contactNamed('Cem');
        Assert.areEqual(cem.Id, results[0].id);
        Assert.areEqual(accountId(), cem.AccountId);
        Assert.areEqual(Date.newInstance(1990, 5, 4), cem.Birthdate);
        Assert.isFalse(results[1].success, 'the platform asks for the last name');
        Assert.isTrue(String.isNotBlank(results[1].message));
        Assert.isTrue(results[2].success, 'the other rows are saved');
        Assert.isFalse(results[3].success, 'the lookup to the record is not the caller\'s to set');
    }

    @IsTest
    static void rejectsAnEntryWithNoIdAndNoKey() {
        for (List<Object> entries : new List<List<Object>>{
            new List<Object>{ new Map<String, Object>{ 'values' => new Map<String, Object>() } },
            new List<Object>{
                addition('new-1', new Map<String, Object>()), addition('new-1', new Map<String, Object>())
            }
        }) {
            try {
                KilimRelatedListController.saveRows(accountId(), 'Contact', 'AccountId', JSON.serialize(entries));
                Assert.fail('accepted');
            } catch (AuraHandledException e) {
                Assert.isTrue(e.getMessage().contains('could not be read'), e.getMessage());
            }
        }
    }

    @IsTest
    static void offersASearchForALookupToOneObject() {
        Id ada = contactNamed('Ada').Id;
        Id bora = contactNamed('Bora').Id;
        update new Contact(Id = ada, ReportsToId = bora);

        KilimRelatedListController.Listing listing = contacts(new List<String>{ 'LastName', 'ReportsToId', 'AccountId' }, 10);
        KilimRelatedListController.Column reportsTo = columnsOf(listing).get('ReportsToId');
        Assert.areEqual('reference', reportsTo.type);
        Assert.isTrue(reportsTo.editable);
        Assert.areEqual('Contact', reportsTo.target);
        Assert.areEqual('Name', reportsTo.targetNameField);
        Assert.areEqual('Bora', rowNamed(listing, 'Ada').get('ReportsToId'), 'shown by name');
        Assert.areEqual(bora, rowNamed(listing, 'Ada').get('ReportsToId__id'));
        Assert.isFalse(columnsOf(listing).get('AccountId').editable, 'the lookup to the record');

        insert new Case(AccountId = accountId());
        listing = KilimRelatedListController.getList(accountId(), 'Case', 'AccountId', new List<String>{ 'OwnerId' }, 10);
        Assert.isFalse(columnsOf(listing).get('OwnerId').editable, 'points to several objects');
        Assert.isNull(columnsOf(listing).get('OwnerId').target);
    }

    @IsTest
    static void savesALookupAndRefusesAnotherObjectOrTheListsOwnLookup() {
        Id ada = contactNamed('Ada').Id;
        Id bora = contactNamed('Bora').Id;
        Id other = [SELECT Id FROM Account WHERE Name = 'Other Account'].Id;

        KilimRelatedListController.Result result = save(new List<Map<String, Object>>{
            change(ada, new Map<String, Object>{ 'ReportsToId' => bora })
        })[0];
        Assert.isTrue(result.success, '' + result.message);
        Assert.areEqual(bora, [SELECT ReportsToId FROM Contact WHERE Id = :ada].ReportsToId);

        for (Map<String, Object> values : new List<Map<String, Object>>{
            new Map<String, Object>{ 'ReportsToId' => other },
            new Map<String, Object>{ 'ReportsToId' => 'Bora' },
            new Map<String, Object>{ 'accountid' => other }
        }) {
            result = save(new List<Map<String, Object>>{ change(ada, values) })[0];
            Assert.isFalse(result.success, JSON.serialize(values));
        }
        Assert.areEqual(accountId(), contactNamed('Ada').AccountId, 'still a child');
    }

    private static List<String> known(Id recordId, List<String> addresses) {
        return KilimRelatedListController.existingEmails(recordId, 'contact', 'accountid', 'email', addresses);
    }

    /** A user with no access but what the permission set made here grants. */
    private static User minimumUser(String name, Boolean readsContacts) {
        User user = new User(
            ProfileId = [SELECT Id FROM Profile WHERE Name = 'Minimum Access - Salesforce'].Id,
            LastName = name,
            Alias = name.left(8),
            Email = name + '@example.com',
            Username = name + '.' + System.currentTimeMillis() + '@kilim.example.com',
            TimeZoneSidKey = 'Europe/Istanbul',
            LocaleSidKey = 'en_US',
            LanguageLocaleKey = 'en_US',
            EmailEncodingKey = 'UTF-8'
        );
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert user;
            PermissionSet granted = new PermissionSet(Name = 'Kilim_Test_' + name, Label = 'Kilim test ' + name);
            insert granted;
            List<ObjectPermissions> permissions = new List<ObjectPermissions>{
                new ObjectPermissions(
                    ParentId = granted.Id, SobjectType = 'Account', PermissionsRead = true,
                    PermissionsViewAllRecords = true
                )
            };
            if (readsContacts) {
                permissions.add(new ObjectPermissions(
                    ParentId = granted.Id, SobjectType = 'Contact', PermissionsRead = true,
                    PermissionsViewAllRecords = true
                ));
            }
            insert permissions;
            insert new PermissionSetAssignment(AssigneeId = user.Id, PermissionSetId = granted.Id);
        }
        return user;
    }

    @IsTest
    static void saysWhichAddressesAChildAlreadyHas() {
        Id recordId = accountId();
        update new Contact(Id = contactNamed('Elsewhere').Id, Email = 'far@example.com');

        List<String> found = known(recordId, new List<String>{
            ' ADA@Example.com ', 'far@example.com', 'new@example.com', 'ada@example.com', '', null
        });

        Assert.areEqual(new List<String>{ 'ada@example.com' }, found, 'lower case, once, children only');
        Assert.isTrue(known(recordId, new List<String>()).isEmpty(), 'nothing asked');
        Assert.isTrue(known(recordId, null).isEmpty(), 'no list');
    }

    @IsTest
    static void findsAChildThatTheListDoesNotShow() {
        Id recordId = accountId();
        List<Contact> many = new List<Contact>();
        for (Integer i = 0; i < 200; i++) {
            many.add(new Contact(LastName = 'Bulk ' + i, AccountId = recordId, Email = 'bulk' + i + '@example.com'));
        }
        insert many;
        List<String> asked = new List<String>();
        for (Integer i = 0; i < 199; i++) {
            asked.add('bulk' + i + '@example.com');
        }
        asked.add('ada@example.com');

        Assert.isTrue(contacts(new List<String>{ 'LastName' }, 1).truncated, 'not every child is shown');
        Assert.areEqual(200, known(recordId, asked).size(), 'every child counts');
    }

    @IsTest
    static void refusesAnAddressQuestionItCannotAnswer() {
        Id recordId = accountId();
        List<String> tooMany = new List<String>();
        for (Integer i = 0; i < 201; i++) {
            tooMany.add(i + '@example.com');
        }
        for (List<Object> question : new List<List<Object>>{
            new List<Object>{ 'Contact', 'AccountId', 'LastName', new List<String>{ 'ada@example.com' }, 'could not be read' },
            new List<Object>{ 'Contact', 'AccountId', 'Email', tooMany, 'could not be read' },
            new List<Object>{ 'Contact', 'AccountId', 'Nope', new List<String>(), 'Nope' },
            new List<Object>{ 'Contact', 'AccountId', null, new List<String>(), 'could not be read' },
            new List<Object>{ 'Contact', 'ReportsToId', 'Email', new List<String>(), 'ReportsToId' },
            new List<Object>{ 'Nothing__c', 'AccountId', 'Email', new List<String>(), 'Nothing__c' }
        }) {
            try {
                KilimRelatedListController.existingEmails(
                    recordId, (String) question[0], (String) question[1], (String) question[2], (List<String>) question[3]
                );
                Assert.fail('answered: ' + question[2]);
            } catch (AuraHandledException e) {
                Assert.isTrue(e.getMessage().contains((String) question[4]), e.getMessage());
            }
        }
    }

    @IsTest
    static void tellsAUserWithoutAccessNothingAboutAddresses() {
        Id recordId = accountId();
        User outsider = minimumUser('outsider', false);

        System.runAs(outsider) {
            try {
                known(recordId, new List<String>{ 'ada@example.com' });
                Assert.fail('told an outsider');
            } catch (AuraHandledException e) {
                Assert.isTrue(e.getMessage().contains('not an object'), e.getMessage());
            }
        }
    }

    @IsTest
    static void comparesOnlyAnEmailFieldTheUserCanRead() {
        Id recordId = accountId();
        User partial = minimumUser('partial', true);
        System.runAs(new User(Id = UserInfo.getUserId())) {
            insert new FieldPermissions(
                ParentId = [SELECT Id FROM PermissionSet WHERE Name = 'Kilim_Test_partial'].Id,
                SobjectType = 'Contact', Field = 'Contact.AccountId', PermissionsRead = true
            );
        }

        System.runAs(partial) {
            try {
                known(recordId, new List<String>{ 'ada@example.com' });
                Assert.fail('compared a field the user cannot read');
            } catch (AuraHandledException e) {
                Assert.isTrue(e.getMessage().contains('no field called email'), e.getMessage());
            }
        }
    }

    @IsTest
    static void tellsTheLengthOfTextColumnsOnly() {
        Map<String, KilimRelatedListController.Column> columns = columnsOf(contacts(CONTACT_FIELDS, 10));

        Assert.areEqual(80, columns.get('LastName').length);
        Assert.areEqual(80, columns.get('Email').length);
        Assert.isNull(columns.get('Birthdate').length);
        Assert.isNull(columns.get('LeadSource').length);
    }

    @IsTest
    static void namesTheRecordADuplicateRuleMatched() {
        Map<String, Object> first = new Map<String, Object>{ 'LastName' => 'Twin', 'Email' => 'twin@example.com' };
        Assert.isTrue(save(new List<Map<String, Object>>{ new Map<String, Object>{ 'key' => 'new-1', 'values' => first } })[0].success);

        KilimRelatedListController.Result again = save(
            new List<Map<String, Object>>{ new Map<String, Object>{ 'key' => 'new-2', 'values' => first } }
        )[0];

        // Whether a rule blocks this is the org's setting; where one does, the match has to be named.
        if (!again.success) {
            Assert.areEqual(contactNamed('Twin').Id, again.matchId);
        }
    }
}
