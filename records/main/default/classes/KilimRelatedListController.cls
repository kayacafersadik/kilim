/**
 * Server side of the Kilim editable related list: lists the children of a record and saves edits to them.
 * Everything runs as the current user: queries and DML use USER_MODE, so object, field and record access
 * apply. Object and field names are only used after describe has found them; values are bind variables.
 */
public with sharing class KilimRelatedListController {
    private static final Integer DEFAULT_ROWS = 50;
    private static final Integer MAX_ROWS = 200;
    private static final Set<Schema.DisplayType> EDITABLE = new Set<Schema.DisplayType>{
        Schema.DisplayType.STRING, Schema.DisplayType.TEXTAREA, Schema.DisplayType.EMAIL, Schema.DisplayType.PHONE,
        Schema.DisplayType.URL, Schema.DisplayType.INTEGER, Schema.DisplayType.DOUBLE, Schema.DisplayType.CURRENCY,
        Schema.DisplayType.PERCENT, Schema.DisplayType.DATE, Schema.DisplayType.BOOLEAN, Schema.DisplayType.PICKLIST
    };
    private static final Set<Schema.DisplayType> TEXTS = new Set<Schema.DisplayType>{
        Schema.DisplayType.STRING, Schema.DisplayType.TEXTAREA, Schema.DisplayType.EMAIL, Schema.DisplayType.PHONE,
        Schema.DisplayType.URL
    };
    private static final Set<Schema.DisplayType> NUMBERS = new Set<Schema.DisplayType>{
        Schema.DisplayType.INTEGER, Schema.DisplayType.LONG, Schema.DisplayType.DOUBLE,
        Schema.DisplayType.CURRENCY, Schema.DisplayType.PERCENT
    };
    /** Compound and binary values have no cell to stand in. */
    private static final Set<Schema.DisplayType> NOT_SHOWN = new Set<Schema.DisplayType>{
        Schema.DisplayType.ADDRESS, Schema.DisplayType.LOCATION, Schema.DisplayType.BASE64
    };

    public class Listing {
        @AuraEnabled public String label;
        @AuraEnabled public List<Column> columns = new List<Column>();
        @AuraEnabled public List<Map<String, Object>> rows = new List<Map<String, Object>>();
        @AuraEnabled public Boolean truncated = false;
        @AuraEnabled public Boolean canEdit = false;
        @AuraEnabled public Boolean canDelete = false;
        @AuraEnabled public Boolean canCreate = false;
        /** Fields a new row must fill that are not among the columns. */
        @AuraEnabled public List<Column> requiredColumns = new List<Column>();
        /** Label of a required field this component cannot edit; no row can be added then. */
        @AuraEnabled public String addBlockedBy;
    }

    public class Column {
        @AuraEnabled public String key;
        @AuraEnabled public String label;
        @AuraEnabled public String type;
        @AuraEnabled public Boolean editable = false;
        @AuraEnabled public Boolean multiline = false;
        @AuraEnabled public Boolean createable = false;
        @AuraEnabled public Boolean required = false;
        /** An email field; its type stays "text". */
        @AuraEnabled public Boolean email = false;
        /** The most characters a text field takes; empty for other types. */
        @AuraEnabled public Integer length;
        /** For a lookup that can be searched: the object it points to and the field that names its records. */
        @AuraEnabled public String target;
        @AuraEnabled public String targetNameField;
        @AuraEnabled public List<Option> options;
    }

    public class Option {
        @AuraEnabled public String label;
        @AuraEnabled public String value;
    }

    public class Result {
        @AuraEnabled public String id;
        /** The key of a new row, as it was sent. */
        @AuraEnabled public String key;
        @AuraEnabled public Boolean success = false;
        @AuraEnabled public String message;
        /** The record a duplicate rule matched a refused row with, when the user may see it. */
        @AuraEnabled public String matchId;
    }

    private class BadValueException extends Exception {
    }

    private class Change {
        String id;
        String key;
        Map<String, Object> values;
        Boolean remove = false;
    }

    /**
     * @param recordId parent record
     * @param childObject API name of the child object
     * @param relationshipField lookup on the child object that points to the parent
     * @param fieldNames fields to show; with none, the name field. Fields the user cannot read are left out
     * @param maxRows rows to return, 50 by default and at most 200
     * @return the columns and the newest children the user can see
     */
    @AuraEnabled(cacheable=true)
    public static Listing getList(Id recordId, String childObject, String relationshipField, List<String> fieldNames, Integer maxRows) {
        Schema.DescribeSObjectResult child = objectNamed(childObject);
        Map<String, Schema.SObjectField> fields = child.fields.getMap();
        String lookup = lookupTo(recordId, child, fields, relationshipField);

        Listing listing = new Listing();
        listing.label = child.getLabelPlural();
        listing.canEdit = child.isUpdateable();
        listing.canDelete = child.isDeletable();
        listing.canCreate = child.isCreateable() && fields.get(lookup).getDescribe().isCreateable();

        List<Schema.DescribeFieldResult> shown = fieldsToShow(child, fields, fieldNames);
        Set<String> selected = new Set<String>{ 'Id' };
        Map<String, String> nameFields = new Map<String, String>();
        for (Schema.DescribeFieldResult field : shown) {
            listing.columns.add(columnOf(field, listing.canEdit, lookup));
            selected.add(field.getName());
            String nameField = relatedNameField(field);
            if (nameField != null) {
                nameFields.put(field.getName(), nameField);
                selected.add(field.getRelationshipName() + '.' + nameField);
            }
        }

        if (listing.canCreate) {
            askForRequired(listing, fields, shown, lookup);
        }

        Integer size = maxRows == null || maxRows < 1 ? DEFAULT_ROWS : Math.min(maxRows, MAX_ROWS);
        Schema.SObjectField created = fields.get('CreatedDate');
        String order = created != null && created.getDescribe().isAccessible() ? 'CreatedDate DESC, Id' : 'Id';
        List<SObject> records = Database.queryWithBinds(
            'SELECT ' + String.join(new List<String>(selected), ', ') + ' FROM ' + child.getName() +
                ' WHERE ' + lookup + ' = :recordId ORDER BY ' + order + ' LIMIT :fetch',
            new Map<String, Object>{ 'recordId' => recordId, 'fetch' => size + 1 },
            AccessLevel.USER_MODE
        );

        for (SObject record : records) {
            if (listing.rows.size() == size) {
                listing.truncated = true;
                break;
            }
            Map<String, Object> row = new Map<String, Object>{ 'id' => record.Id };
            for (Schema.DescribeFieldResult field : shown) {
                row.put(field.getName(), valueIn(record, field, nameFields));
                if (field.getType() == Schema.DisplayType.REFERENCE) {
                    row.put(field.getName() + '__id', record.get(field.getName()));
                }
            }
            listing.rows.add(row);
        }
        return listing;
    }

    /**
     * Saves changed values of children of the record, deletes the ones marked for it, into the Recycle Bin, and
     * creates new ones under the record. A row that fails does not stop the others.
     *
     * @param recordId parent record
     * @param childObject API name of the child object
     * @param relationshipField lookup on the child object that points to the parent
     * @param changesJson at most 200 rows, each {"id": "...", "values": {"FieldName": value}},
     *        {"id": "...", "delete": true} or, for a new row, {"key": "...", "values": {...}}
     * @return one result for each row, in the same order
     */
    @AuraEnabled
    public static List<Result> saveRows(Id recordId, String childObject, String relationshipField, String changesJson) {
        Schema.DescribeSObjectResult child = objectNamed(childObject);
        Map<String, Schema.SObjectField> fields = child.fields.getMap();
        String lookup = lookupTo(recordId, child, fields, relationshipField);
        List<Change> changes = read(changesJson);
        for (Change change : changes) {
            if (change.id != null && !change.remove && !child.isUpdateable()) {
                throw error(String.format(Label.Kilim_ListNoEdit, new List<String>{ child.getLabelPlural() }));
            }
        }
        Set<Id> children = childrenAmong(changes, child, lookup, recordId);

        List<Result> results = new List<Result>();
        List<SObject> updates = new List<SObject>();
        List<Result> updated = new List<Result>();
        List<Id> deletes = new List<Id>();
        List<Result> deleted = new List<Result>();
        List<SObject> inserts = new List<SObject>();
        List<Result> inserted = new List<Result>();
        for (Change change : changes) {
            Result result = new Result();
            result.id = change.id;
            result.key = change.key;
            results.add(result);
            if (change.id == null) {
                if (!child.isCreateable()) {
                    result.message = String.format(Label.Kilim_ListNoCreate, new List<String>{ child.getLabelPlural() });
                    continue;
                }
                try {
                    inserts.add(newRecord(change.values, child, fields, lookup, recordId));
                    inserted.add(result);
                } catch (BadValueException e) {
                    result.message = e.getMessage();
                }
                continue;
            }
            Id id = idOf(change.id, child);
            if (id == null || !children.contains(id)) {
                result.message = Label.Kilim_ListNotChild;
                continue;
            }
            if (change.remove) {
                if (child.isDeletable()) {
                    deletes.add(id);
                    deleted.add(result);
                } else {
                    result.message = String.format(Label.Kilim_ListNoDelete, new List<String>{ child.getLabelPlural() });
                }
                continue;
            }
            try {
                updates.add(filled(child.getSObjectType().newSObject(id), change.values, child, fields, lookup, false));
                updated.add(result);
            } catch (BadValueException e) {
                result.message = e.getMessage();
            }
        }

        List<Database.DeleteResult> removals = Database.delete(deletes, false, AccessLevel.USER_MODE);
        for (Integer i = 0; i < removals.size(); i++) {
            report(deleted[i], removals[i].isSuccess(), removals[i].getErrors());
        }
        List<Database.SaveResult> saves = Database.update(updates, false, AccessLevel.USER_MODE);
        for (Integer i = 0; i < saves.size(); i++) {
            report(updated[i], saves[i].isSuccess(), saves[i].getErrors());
        }
        List<Database.SaveResult> creations = Database.insert(inserts, false, AccessLevel.USER_MODE);
        for (Integer i = 0; i < creations.size(); i++) {
            report(inserted[i], creations[i].isSuccess(), creations[i].getErrors());
            inserted[i].id = creations[i].getId();
        }
        return results;
    }

    /**
     * Which of the addresses already belong to a child of the record, whether or not the list shows that child.
     * Only children and fields the user can read count.
     *
     * @param recordId parent record
     * @param childObject API name of the child object
     * @param relationshipField lookup on the child object that points to the parent
     * @param emailField the email field of the child object to compare
     * @param emails at most 200 addresses
     * @return the ones found, in lower case, each once
     */
    @AuraEnabled
    public static List<String> existingEmails(
        Id recordId, String childObject, String relationshipField, String emailField, List<String> emails
    ) {
        Schema.DescribeSObjectResult child = objectNamed(childObject);
        Map<String, Schema.SObjectField> fields = child.fields.getMap();
        String lookup = lookupTo(recordId, child, fields, relationshipField);
        Schema.DescribeFieldResult field = emailFieldOf(child, fields, emailField);
        if (emails?.size() > MAX_ROWS) {
            throw error(Label.Kilim_ListBadRequest);
        }
        Set<String> asked = new Set<String>();
        for (String email : emails ?? new List<String>()) {
            if (String.isNotBlank(email)) {
                asked.add(email.trim().toLowerCase());
            }
        }
        if (asked.isEmpty()) {
            return new List<String>();
        }
        Set<String> found = new Set<String>();
        // Grouped, so that many children with one address cannot crowd the others out of the answer.
        for (SObject address : Database.queryWithBinds(
            'SELECT ' + field.getName() + ' address FROM ' + child.getName() + ' WHERE ' + lookup +
                ' = :recordId AND ' + field.getName() + ' IN :asked GROUP BY ' + field.getName(),
            new Map<String, Object>{ 'recordId' => recordId, 'asked' => asked },
            AccessLevel.USER_MODE
        )) {
            found.add(String.valueOf(address.get('address')).toLowerCase());
        }
        return new List<String>(found);
    }

    private static Schema.DescribeFieldResult emailFieldOf(
        Schema.DescribeSObjectResult child, Map<String, Schema.SObjectField> fields, String name
    ) {
        if (String.isBlank(name)) {
            throw error(Label.Kilim_ListBadRequest);
        }
        Schema.DescribeFieldResult field = fields.get(name.trim())?.getDescribe();
        if (field == null || !field.isAccessible()) {
            throw error(String.format(Label.Kilim_ListNoField, new List<String>{ child.getName(), name.trim() }));
        }
        if (field.getType() != Schema.DisplayType.EMAIL) {
            throw error(Label.Kilim_ListBadRequest);
        }
        return field;
    }

    private static void report(Result result, Boolean success, List<Database.Error> problems) {
        result.success = success;
        if (success) {
            return;
        }
        List<String> messages = new List<String>();
        for (Database.Error problem : problems) {
            messages.add(problem.getMessage());
            if (problem instanceof Database.DuplicateError) {
                result.matchId = firstMatch(((Database.DuplicateError) problem).getDuplicateResult());
            }
        }
        result.message = String.join(messages, '; ');
    }

    private static String firstMatch(Datacloud.DuplicateResult duplicate) {
        for (Datacloud.MatchResult match : duplicate.getMatchResults()) {
            for (Datacloud.MatchRecord found : match.getMatchRecords()) {
                return found.getRecord().Id;
            }
        }
        return null;
    }

    private static Schema.DescribeSObjectResult objectNamed(String name) {
        Schema.SObjectType type = String.isBlank(name) ? null : Schema.getGlobalDescribe().get(name.trim());
        Schema.DescribeSObjectResult child = type?.getDescribe();
        if (child == null || !child.isAccessible() || !child.isQueryable()) {
            throw error(String.format(Label.Kilim_ListNoObject, new List<String>{ String.valueOf(name) }));
        }
        return child;
    }

    /** The API name of the relationship field, once it is known to be a lookup to the record's object. */
    private static String lookupTo(
        Id recordId, Schema.DescribeSObjectResult child, Map<String, Schema.SObjectField> fields, String name
    ) {
        Schema.DescribeFieldResult field = String.isBlank(name) ? null : fields.get(name.trim())?.getDescribe();
        if (recordId == null || field == null || !field.isAccessible() ||
            !field.getReferenceTo().contains(recordId.getSobjectType())) {
            throw error(String.format(Label.Kilim_ListBadRelationship, new List<String>{ child.getName(), String.valueOf(name) }));
        }
        return field.getName();
    }

    private static List<Schema.DescribeFieldResult> fieldsToShow(
        Schema.DescribeSObjectResult child, Map<String, Schema.SObjectField> fields, List<String> names
    ) {
        Map<String, Schema.DescribeFieldResult> shown = new Map<String, Schema.DescribeFieldResult>();
        Boolean asked = false;
        for (String name : names ?? new List<String>()) {
            if (String.isBlank(name)) {
                continue;
            }
            asked = true;
            Schema.SObjectField found = fields.get(name.trim());
            if (found == null) {
                throw error(String.format(Label.Kilim_ListNoField, new List<String>{ child.getName(), name.trim() }));
            }
            Schema.DescribeFieldResult field = found.getDescribe();
            if (NOT_SHOWN.contains(field.getType())) {
                throw error(String.format(Label.Kilim_ListFieldNotShown, new List<String>{ field.getLabel() }));
            }
            if (field.isAccessible()) {
                shown.put(field.getName(), field);
            }
        }
        if (!asked) {
            for (Schema.SObjectField candidate : fields.values()) {
                Schema.DescribeFieldResult field = candidate.getDescribe();
                if (field.isNameField() && field.isAccessible()) {
                    shown.put(field.getName(), field);
                    break;
                }
            }
        }
        if (shown.isEmpty()) {
            throw error(Label.Kilim_ListNoFields);
        }
        return shown.values();
    }

    private static Boolean hasEditor(Schema.DescribeFieldResult field) {
        if (field.getType() == Schema.DisplayType.REFERENCE) {
            return canSearch(field);
        }
        // A plain input would show a rich text field's markup, and a dependent picklist needs its controlling value.
        return EDITABLE.contains(field.getType()) && !field.isDependentPicklist() && !field.isHtmlFormatted();
    }

    /** A record search needs one object to search and a name to show; record types are not searched. */
    private static Boolean canSearch(Schema.DescribeFieldResult field) {
        List<Schema.SObjectType> targets = field.getReferenceTo();
        return targets.size() == 1 && targets[0].getDescribe().getName() != 'RecordType' && relatedNameField(field) != null;
    }

    /** Whether a new record cannot be saved without a value the user gives. */
    private static Boolean isRequired(Schema.DescribeFieldResult field, String lookup) {
        return field.isCreateable() && !field.isNillable() && !field.isDefaultedOnCreate() &&
            field.getType() != Schema.DisplayType.BOOLEAN && field.getName() != lookup;
    }

    private static void askForRequired(
        Listing listing, Map<String, Schema.SObjectField> fields, List<Schema.DescribeFieldResult> shown, String lookup
    ) {
        Set<String> listed = new Set<String>();
        for (Schema.DescribeFieldResult field : shown) {
            listed.add(field.getName());
        }
        for (Schema.SObjectField candidate : fields.values()) {
            Schema.DescribeFieldResult field = candidate.getDescribe();
            if (!isRequired(field, lookup)) {
                continue;
            }
            if (!hasEditor(field)) {
                listing.canCreate = false;
                listing.addBlockedBy = field.getLabel();
                listing.requiredColumns.clear();
                return;
            }
            if (!listed.contains(field.getName())) {
                listing.requiredColumns.add(columnOf(field, listing.canEdit, lookup));
            }
        }
    }

    private static Column columnOf(Schema.DescribeFieldResult field, Boolean canEdit, String lookup) {
        Column column = new Column();
        column.key = field.getName();
        column.label = field.getLabel();
        column.type = typeOf(field.getType());
        column.editable = canEdit && field.isUpdateable() && hasEditor(field) && field.getName() != lookup;
        column.createable = field.isCreateable() && hasEditor(field) && field.getName() != lookup;
        column.required = isRequired(field, lookup);
        column.email = field.getType() == Schema.DisplayType.EMAIL;
        if (TEXTS.contains(field.getType())) {
            column.length = field.getLength();
        }
        if (field.getType() == Schema.DisplayType.REFERENCE && canSearch(field)) {
            column.target = field.getReferenceTo()[0].getDescribe().getName();
            column.targetNameField = relatedNameField(field);
        }
        column.multiline = field.getType() == Schema.DisplayType.TEXTAREA;
        if (field.getType() == Schema.DisplayType.PICKLIST) {
            column.options = new List<Option>();
            for (Schema.PicklistEntry entry : field.getPicklistValues()) {
                if (entry.isActive()) {
                    Option option = new Option();
                    option.label = entry.getLabel();
                    option.value = entry.getValue();
                    column.options.add(option);
                }
            }
        }
        return column;
    }

    private static String typeOf(Schema.DisplayType type) {
        if (NUMBERS.contains(type)) {
            return 'number';
        }
        switch on type {
            when DATE {
                return 'date';
            }
            when DATETIME {
                return 'datetime';
            }
            when BOOLEAN {
                return 'checkbox';
            }
            when PICKLIST {
                return 'picklist';
            }
            when REFERENCE {
                return 'reference';
            }
            when else {
                return 'text';
            }
        }
    }

    /** The field that names the record a lookup points to, or null when there is none to read. */
    private static String relatedNameField(Schema.DescribeFieldResult field) {
        if (field.getType() != Schema.DisplayType.REFERENCE || field.getRelationshipName() == null) {
            return null;
        }
        List<Schema.SObjectType> targets = field.getReferenceTo();
        // A lookup to several objects reads their shared Name.
        if (targets.size() != 1) {
            return 'Name';
        }
        Schema.DescribeSObjectResult target = targets[0].getDescribe();
        if (target.isAccessible()) {
            for (Schema.SObjectField candidate : target.fields.getMap().values()) {
                Schema.DescribeFieldResult name = candidate.getDescribe();
                if (name.isNameField() && name.isAccessible()) {
                    return name.getName();
                }
            }
        }
        return null;
    }

    private static Object valueIn(SObject record, Schema.DescribeFieldResult field, Map<String, String> nameFields) {
        if (field.getType() == Schema.DisplayType.REFERENCE) {
            String nameField = nameFields.get(field.getName());
            return nameField == null ? null : record.getSObject(field.getRelationshipName())?.get(nameField);
        }
        Object value = record.get(field.getName());
        return value != null && field.isHtmlFormatted() ? String.valueOf(value).stripHtmlTags() : value;
    }

    private static List<Change> read(String body) {
        List<Change> changes = new List<Change>();
        Set<String> ids = new Set<String>();
        try {
            for (Object item : (List<Object>) JSON.deserializeUntyped(body)) {
                Map<String, Object> entry = (Map<String, Object>) item;
                Change change = new Change();
                change.id = (String) entry.get('id');
                change.key = change.id == null ? (String) entry.get('key') : null;
                change.values = (Map<String, Object>) entry.get('values');
                change.remove = entry.get('delete') == true;
                String name = change.id != null ? 'id:' + change.id : 'key:' + change.key;
                Boolean named = change.id != null || (String.isNotBlank(change.key) && !change.remove);
                if (named && (change.remove || change.values != null) && ids.add(name)) {
                    changes.add(change);
                } else {
                    changes = null;
                    break;
                }
            }
        } catch (Exception e) {
            changes = null;
        }
        if (changes == null || changes.size() > MAX_ROWS) {
            throw error(Label.Kilim_ListBadRequest);
        }
        return changes;
    }

    /** The id when the text is an id of the child object, otherwise null. */
    private static Id idOf(String text, Schema.DescribeSObjectResult child) {
        // A new row has no id yet, and Id.valueOf refuses a null.
        if (String.isBlank(text)) {
            return null;
        }
        try {
            Id id = Id.valueOf(text);
            return id != null && id.getSobjectType() == child.getSObjectType() ? id : null;
        } catch (StringException e) {
            return null;
        }
    }

    private static Set<Id> childrenAmong(
        List<Change> changes, Schema.DescribeSObjectResult child, String lookup, Id recordId
    ) {
        Set<Id> ids = new Set<Id>();
        for (Change change : changes) {
            Id id = idOf(change.id, child);
            if (id != null) {
                ids.add(id);
            }
        }
        return new Map<Id, SObject>(Database.queryWithBinds(
            'SELECT Id FROM ' + child.getName() + ' WHERE Id IN :ids AND ' + lookup + ' = :recordId',
            new Map<String, Object>{ 'ids' => ids, 'recordId' => recordId },
            AccessLevel.USER_MODE
        )).keySet();
    }

    /** A new child of the record; the lookup to it is set here and is not the caller's to give. */
    private static SObject newRecord(
        Map<String, Object> values, Schema.DescribeSObjectResult child, Map<String, Schema.SObjectField> fields,
        String lookup, Id recordId
    ) {
        SObject record = filled(child.getSObjectType().newSObject(), values, child, fields, lookup, true);
        record.put(lookup, recordId);
        return record;
    }

    private static SObject filled(
        SObject record, Map<String, Object> values, Schema.DescribeSObjectResult child,
        Map<String, Schema.SObjectField> fields, String lookup, Boolean creating
    ) {
        for (String name : values.keySet()) {
            Schema.SObjectField found = fields.get(name);
            if (found == null) {
                throw new BadValueException(String.format(Label.Kilim_ListNoField, new List<String>{ child.getName(), name }));
            }
            Schema.DescribeFieldResult field = found.getDescribe();
            // The lookup to the record is not the caller's to give: it decides which list the row is in.
            if (field.getName() == lookup || !(creating ? field.isCreateable() : field.isUpdateable()) || !hasEditor(field)) {
                throw new BadValueException(String.format(Label.Kilim_ListFieldNotEditable, new List<String>{ field.getLabel() }));
            }
            record.put(field.getName(), convert(values.get(name), field));
        }
        return record;
    }

    private static Object convert(Object value, Schema.DescribeFieldResult field) {
        String text = value == null ? '' : String.valueOf(value);
        BadValueException bad = new BadValueException(
            String.format(Label.Kilim_ListBadValue, new List<String>{ field.getLabel() })
        );
        if (field.getType() == Schema.DisplayType.BOOLEAN) {
            if (text != 'true' && text != 'false') {
                throw bad;
            }
            return text == 'true';
        }
        if (text == '') {
            return null;
        }
        if (field.getType() == Schema.DisplayType.REFERENCE) {
            try {
                Id id = Id.valueOf(text);
                if (id.getSobjectType() == field.getReferenceTo()[0]) {
                    return id;
                }
            } catch (StringException e) {
                throw bad;
            }
            throw bad;
        }
        try {
            if (field.getType() == Schema.DisplayType.DATE) {
                Date day = Date.valueOf(text);
                // Date.valueOf rolls an impossible day over into the next month.
                if (String.valueOf(day) != text) {
                    throw bad;
                }
                return day;
            }
            if (NUMBERS.contains(field.getType())) {
                Decimal numeric = Decimal.valueOf(text);
                if (field.getType() != Schema.DisplayType.INTEGER) {
                    return numeric;
                }
                if (Math.abs(numeric) > 2147483647 || numeric != numeric.round(System.RoundingMode.DOWN)) {
                    throw bad;
                }
                return numeric.intValue();
            }
        } catch (TypeException e) {
            throw bad;
        }
        return text;
    }

    private static AuraHandledException error(String message) {
        AuraHandledException e = new AuraHandledException(message);
        e.setMessage(message);
        return e;
    }
}
