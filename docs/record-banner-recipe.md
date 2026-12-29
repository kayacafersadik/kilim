# Agent recipe: Kilim Record Banner

For an agent or an admin putting a warning banner on a record page. One band shows the most severe matching condition large, with the record's own values; the other matches are one click away.

## Use it when

- People must notice something about a record before they work on it: an overdue invoice, a contract about to end, a missing phone number.
- Several conditions can apply at once and they differ in severity.
- The condition is a stored value of the record, or can be made one with a formula field.

## Do not use it when

- The save must be blocked: use a validation rule. The banner cannot stop or intercept a save.
- One fixed text is enough: a Rich Text component with visibility rules does that.
- The condition is on related records (for example three open cases) and there is no roll-up or formula field for it.
- People must dismiss the message or act from it: the banner has no buttons of its own.
- The page is not a Lightning record page (the only supported target).

## Contract

| Item | Value |
|---|---|
| Component | `c-kilim-record-banner` (**Kilim Record Banner** in App Builder) |
| Input | `recordId` and `objectApiName`, set by the record page |
| Events | none |
| Data | the saved record, read as the current user with Lightning Data Service; no Apex |
| Updates | when the record is saved on the same page |
| Shown | nothing while loading, when no rule matches, or when the record cannot be read |

## Properties

| Property | App Builder label | Value |
|---|---|---|
| `errorRules` | Error rules | rules shown as errors (red), first |
| `warningRules` | Warning rules | rules shown as warnings (amber), after errors |
| `infoRules` | Info rules | rules shown as information (blue), last |

All three are optional. The lead message is the first match in that order; the rest are counted on **+N more** in the same order.

## Rule syntax

`Field=value: message`, rules separated by `;`.

```
errorRules:   Invoice_Overdue__c=true: Invoice overdue by {Days_Overdue__c} days
warningRules: Contract_Ending__c=true: Contract ends on {Contract_End__c}; Phone=: No phone number on this account
infoRules:    Type=Customer - Channel: Sold through a partner
```

- `Field` is the API name of a field of the record's own object. No related fields such as `Owner.Name`. Upper and lower case do not matter.
- `value` is compared exactly with the **stored** value: `true` or `false` for a checkbox, the API value of a picklist (not its translated label), a plain number without thousands separators, `2027-01-14` for a date.
- An empty value (`Phone=`) matches a blank field.
- `message` is plain text. `{Field}` shows that field the way Salesforce formats it; a lookup or owner field (`{OwnerId}`, `{Parent__c}`) shows the name of the record it points to; a checkbox shows `true` or `false`; a blank field shows nothing.
- A value cannot contain `:` or `;`. A message cannot contain `;`, and `{` `}` are only for field names.

## Limits

- Only equality. For comparisons, date arithmetic or AND/OR, make a formula field (a checkbox such as `Contract_Ending__c`) and match it.
- A rule that cannot be read is left out without a message, and so is a rule naming a field that does not exist or that the user cannot read, whether in its condition or its message. Users with different field access can therefore see different banners.
- A rules property of over 4,000 characters deploys through the Metadata API. The limit of the App Builder editor itself was not measured.
- Compound fields such as `BillingAddress` cannot be used; name their parts (`BillingStreet`, `BillingCity`).
- A placeholder on a lookup whose name cannot be read (a case has no name field, some standard lookups give no name, or the user cannot see the record) leaves its rule out.
- The banner warns; it does not enforce anything.

## Permissions

- No permission set and no Apex class. The user needs read access to the record and to the fields the rules name.

## Set up

1. Deploy.

   ```
   sf project deploy start --source-dir ui --source-dir records --target-org <alias>
   ```

   For Turkish labels see the [related list recipe](related-list-recipe.md#set-up): one translation file covers the whole library.

2. In App Builder, drag **Kilim Record Banner** to the top of the record page, fill the rules, save and activate. Ask the person before activating: it changes what every user of the page sees.

## Check

Open a record that matches a rule: the message shows with its icon. Change the field so that it no longer matches and save: the message leaves without a reload. If an expected message is missing, check the field's API name, the stored value, and the user's read access to every field the rule names.
