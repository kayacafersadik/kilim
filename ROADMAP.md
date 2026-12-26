# Roadmap

> The version table below is replaced by `docs/specs/2026-12-26-kilim-pieces-design.md`: Kilim is built as separate pieces.

Kilim is a framework for Salesforce (LWC): a documented core (tokens, states, conventions, test helpers) that components are built on. CRM components are its first use.

The core is kept in its own folder from 0.1, and something moves into it only when a component needs it.

A version ships when it is done. There are no dates.

| Version | Content | Done when | Status |
|---|---|---|---|
| 0.1 | Core (tokens, loading/empty/error states, test helpers) in its own folder, and a KPI card built on it | See [the 0.1 design](docs/specs/2026-12-26-v0.1-foundation-kpi-card-design.md) | Designed, not approved |
| 0.2 | Activity timeline with filters, for a record page | Tasks and events of one record, filter by type, keyboard usable, respects sharing and field access | Planned |
| 0.3 | Editable Kanban for record and app pages, and Flow screens | Drag and drop plus a keyboard alternative, column totals, failed saves roll back | Planned |
| 0.4 | Field selector (from the existing repo) and condition builder | Selector uses the shared states; builder outputs a documented filter format | Planned |
| 1.0 | Core public API documented and stable | Someone else can write a new component using only that documentation | Planned |

## Before starting any version

1. Read the current Salesforce release notes. If the platform now does the job, drop or change the version.
2. Compare with existing options (native Kanban and Path, Flow Kanban, UnofficialSF, Avonni) and write down what is different here.
3. Write a short design and get it approved.

## Practices, and from which version
Taken from studying other Salesforce libraries (Nebula Logger, apex-rollup, pozil lookup, lwc-recipes, Rowhouse, FandryUI, Avonni, UnofficialSF).

| From | Practice |
|---|---|
| 0.1 | Public `--kilim-*` styling hooks over SLDS 2 global hooks; no dependence on `--slds-c-*` (check the current guide) |
| 0.1 | One `verify` command, run in CI: Jest with accessibility checks, SLDS Linter, Code Analyzer |
| 0.1 | One unlocked package plus source deploy; semantic versions; CHANGELOG with install links |
| 0.2 | Contributing: issue first, DCO sign-off, a short list of enforced rules |
| 0.2 | Sample app kept outside the package; per component its API, styling hooks and a "native vs. this" note |
| 1.0 | Documented public API with a deprecation policy, and `llms.txt` |

Lesson to keep in mind: large catalogues with one maintainer go stale, and the platform can overtake a component.

## Not planned

Generic record lookup, generic datatable, a React version.

## Contributing

Contributions are not open yet. A contributing guide comes with 0.2, once the conventions have survived two components.
