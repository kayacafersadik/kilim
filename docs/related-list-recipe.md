# Agent recipe: Kilim Related List

For an agent or an admin adding the editable related list to a record page.

## Use it when

- Users correct several child records of a record (contacts, cases, order lines) and should see what will change before one Save.
- Rows are added or removed there too, without leaving the record.

- Users add many rows at once from a spreadsheet or a CSV file (see [Paste or import](#paste-or-import)).

## Do not use it when

- The page is not a Lightning record page (the only supported target).
- Existing records must be updated or deleted from a file, or lookups filled from one: import only adds rows.
- Users need more than the 200 newest children, or their own sorting and filtering on the server.
- A new record needs a record type chosen, or picklist values filtered by record type.
- A lookup's field filter must limit the search: the search does not apply lookup filters (the org still refuses a wrong choice on Save).

## Contract

| Item | Value |
|---|---|
| Component | `c-kilim-related-list` (**Kilim Related List** in App Builder) |
| Input | `recordId`, set by the record page |
| Events | none |
| Data | read and saved as the current user (`USER_MODE`); every row is checked to be a child of the record |
| Saving | one Save for changes, new rows and deletions; a refused row stays unsaved with the org's message, the others are saved |
| Deleting | the record goes to the Recycle Bin on Save, with whatever the org deletes along with it |

## Properties

| Property | App Builder label | Value |
|---|---|---|
| `childObject` | Child object | API name, such as `Contact`. Required |
| `relationshipField` | Lookup field | the lookup on the child object that points to the record, such as `AccountId`. Required |
| `fields` | Fields | field API names, comma separated, such as `LastName,Email,Phone`. Empty: the name. A misspelled name shows an error instead of the list |
| `title` | Title | empty: the plural name of the object |
| `maxRows` | Rows | the newest records, 50 by default, at most 200 |
| `allowAdd` | Allow add | `false` by default. Offers **Add row** to users who can create the child object |
| `allowDelete` | Allow delete | `false` by default. Offers **Delete** to users who can delete the child object |
| `colourRules` | Colour rules | see below. Empty: no colours |

`allowAdd` and `allowDelete` only show or hide buttons. Who may create or delete is decided by object permissions.

### Colour rules

Fill a cell when it holds a value: `Field: value=tone, value=tone; OtherField: value=tone`.

```
StageName: Closed Won=green, Closed Lost=madder; IsActive__c: false=stone
```

- Tones: `indigo`, `teal`, `plum`, `walnut`, `green`, `madder`, `saffron`, `stone`.
- The value is the stored value (the API value of a picklist, `true` or `false` for a checkbox), matched exactly. For a lookup it is the name shown, not the id.
- A value cannot contain `,` `;` or `=`.
- A rule or pair that cannot be read, or names an unlisted field or an unknown tone, is ignored.
- Colour is decoration: the value stays readable in the cell.

## Paste or import

Where the list offers **Add row** it also offers **Paste or import**. It opens a box: paste rows copied from a spreadsheet, or drop or choose a `.csv`, `.tsv` or `.txt` file. The first line with text holds the headings; values are separated by tabs, commas or semicolons and may be quoted. The rows appear in the list as new rows, and nothing is written until **Save**.

- Headings are matched to the columns a new row can fill, by field label or API name, ignoring case. Above each listed column the user can pick another pasted column or **Do not import**. A repeated heading is offered as `Email (2)`, and a column with values but no heading as `Column 4`, by its position; pasted columns that go nowhere are named under **Not imported**. A required field that is not listed is filled by a matching heading and shown under its row; it cannot be re-matched, and takes its matching pasted column back when a heading that took it lets it go.
- A lookup column is not filled from the paste; choose it in the row with the record search.
- Dates are read as `YYYY-MM-DD` or as the user's locale writes them, with a four-digit year; numbers with the locale's separators, without currency or percent signs; checkboxes as `true`/`false`, `yes`/`no` or `1`/`0`; picklists by value or label.
- A value that cannot be read, or a required value that is missing, is marked in its cell. An email address typed with `(at)`, `[at]`, spaces, or a comma for a dot, offers the corrected address when that gives one the list accepts; when other words follow a complete address (`ada@x.com thanks`), nothing is offered and the cell is corrected by hand. A checkbox value that is not one of those offers **Leave unchecked**.
- With an email column listed, a row whose address a child of the record already has (shown or not), or an earlier pasted row has, is marked a duplicate: **Skip this row** removes it, **Add anyway** accepts it. Only records the user can read are compared, on the first listed email column. Without a listed email column there is no duplicate warning.
- One thread per imported row shows ready, needs a fix or duplicate, and moves to its row.
- **Save** writes the ready rows only; the others stay in the list. **Cancel**, or leaving the record, discards them.
- A file of at most 2 MB; a larger one is not read, and the message says the limit.
- At most 200 rows. More than that, or more than 200 unsaved changes in all, adds nothing and says so. So does a text without headings and a row, without a matching heading, or that is not readable text (save a CSV file as UTF-8). A row with more values than there are headings adds nothing either, and the message says which row; a text whose heading line has no tab, comma or semicolon is one column, and its values are kept whole.
- Excel (`.xlsx`) files are not read, and no record type can be chosen.

## Limits

- Editable: text, long text, email, phone, URL, number, currency, percent, date, checkbox, picklist, and lookups that point to one object.
- Read-only: lookups to several objects, the lookup to this record, date and time, multi-select and dependent picklists, rich text, formulas and other fields that cannot be updated. Address and location fields cannot be listed.
- A lookup is searched with Salesforce's record picker; an object it does not support cannot be searched.
- A new row asks for every field the org requires. If one of them cannot be edited here, adding is off and the list names the field.
- Validation rules and layout-required settings are not checked before Save; the org's message appears on the row.
- At most 200 changed, new and deleted rows in one Save.
- Fields the user cannot read are left out. Unsaved changes are lost when you leave the page.

## Permissions

- Permission set `Kilim_Related_List`: the Apex class only.
- The user's own access does the rest: read on the child object and its fields to see the list, edit to change rows, create to add, delete to delete, and read on a looked-up object to search it.

## Set up

1. Deploy.

   ```
   sf project deploy start --source-dir ui --source-dir records --target-org <alias>
   ```

   Turkish labels are optional and cover the whole library. Enable Translation Workbench and Turkish first, install the other pieces, then deploy `tr`:

   ```
   sf project deploy start --source-dir files --source-dir player --source-dir shelf --source-dir flow --target-org <alias>
   sf project deploy start --source-dir tr --target-org <alias>
   ```

2. Give each user access (without `--on-behalf-of`, only the CLI user gets it): `sf org assign permset --name Kilim_Related_List --on-behalf-of <username> --target-org <alias>`
3. In App Builder, drag **Kilim Related List** onto a wide region of the record page, set `childObject` and `relationshipField`, save and activate. Ask the person before turning on `allowDelete`, and before activating: both change what users of the page can do.

## Check

Open a record with children: the rows appear with **No unsaved changes**. Change a cell: the saved value stays visible under the new one, and **Cancel** restores it. A user without edit access sees the list read-only.
