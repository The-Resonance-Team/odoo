# Embedded-action and default-value schema coverage

This slice adds three base physical tables and completes the previously deferred
embedded-action fields on `SavedFilter`. It stores metadata only. Python method
names, domains, contexts, default conditions, and JSON text are inert; visibility,
authorization, UI behavior, default resolution/validation, runtime configuration,
and addon installation are not implemented.

| Odoo model or relation               | Rewrite model        | Mapped fields                                                                                                                                                                                                                                   | Deferred                                                                                                   |
| ------------------------------------ | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `ir.embedded.actions`                | `EmbeddedAction`     | Translated name, sequence, required parent window action, BigInt parent record ID plus source model name, optional canonical target action or Python method, optional user, default view mode, inert domain/context, timestamps, source checks. | Parent-record resolution, Python execution, visibility, deletability, name computation.                    |
| `ir_embedded_actions_res_groups_rel` | `EmbeddedActionRole` | Canonical embedded action and role membership.                                                                                                                                                                                                  | Authorization.                                                                                             |
| `ir.default`                         | `DefaultValue`       | Required model-field link, nullable user/company scope, opaque condition, exact JSON text, timestamps, cascade FKs and source indexes.                                                                                                          | JSON/type validation, default lookup/precedence, cache invalidation, access checks, runtime configuration. |

## Canonical and polymorphic references

`EmbeddedAction.parentActionId` references the existing `ActionWindow.actionId`;
it does not create a second action identity. `EmbeddedAction.actionId` references
the canonical `Action`, so any existing action subtype can be the target without
duplicating parent fields. Both links cascade on delete, matching the source
field declarations.

`parentRecordId` is a generated target `BigInt`, widened from Odoo's source
`integer`. `parentModelName` preserves the source model variant. No foreign key is
possible because the target model is dynamic. A future importer must resolve
`(parentModelName, legacy parent_res_id)` to the generated target ID and fail
closed when ambiguous; it must not copy a legacy integer as a target identity.

The captured Odoo schema has a physical FK for `parent_action_id` but no physical
FK for `action_id` to the inherited action parent. The rewrite intentionally uses
its canonical `Action` table and enforces the source-declared cascade semantics
with a real FK; this avoids a raw inherited-table dependency.

`SavedFilter.embeddedActionId` references the canonical `EmbeddedAction`, and
`embeddedParentRecordId` stores the generated target record ID. The source check
that a parent record ID requires an embedded action is reproduced. The source
composite filter index and partial embedded-action index are also reproduced.
Existing saved-filter rows gain SQL NULL columns and retain all values.

## Source checks and defaults

The migration reproduces both embedded-action SQL checks:

- exactly one of `actionId` or `pythonMethod` is non-null;
- a non-null `pythonMethod` requires a non-null name.

`DefaultValue.jsonValue` remains required text, not parsed JSONB, so formatting
and invalid legacy text are not silently rewritten. Odoo validates JSON and field
types in Python; the captured SQL schema has no such check, so none is invented.
User and company scopes are nullable and all three scope links cascade on delete.
No unique constraint is added: Odoo's `set()` method performs scope replacement in
application code, while the physical table permits duplicates.

This generic metadata must not be used to implement tax configuration. Taxes
use their own tables (ADR 0010).

## Migration and tests

Migration `20261128270000_base_embedded_actions_defaults` is additive except for
replacing two rewrite-only saved-filter indexes with the source-shaped composite
and partial indexes. It preserves existing rows and the unresolved paper-format
state from migration `20261128260000`.

- `tests/embedded-actions-defaults.integration.ts` verifies canonical action/window
  links, exact BigInt parent IDs, role/filter/user links, nullable default scopes,
  duplicate-scope storage, exact JSON text, and cascade behavior.
- `tests/embedded-defaults-upgrade.integration.ts` applies real history through
  `20261128260000`, preserves existing saved-filter/report rows, checks source
  constraints and BigInt values, and verifies complete rollback after a genuine
  migration failure.

Sources: `odoo-old/odoo/addons/base/models/ir_embedded_actions.py` and
`ir_default.py`; physical evidence comes from the existing PostgreSQL 17 snapshot.

## Modern rewrite (migration `20261128410000_modern_ui_actions`)

Ids are `GENERATED ALWAYS AS IDENTITY`; timestamps (including `CronJob.next_call`/`last_call` and `CronTrigger.call_at`) are `timestamptz(6)`. Closed selections have CHECKs; translated JSON columns must be objects or NULL; `ActionWindowView_action_id_idx` is dropped and `SavedFilter.action_id` and `ViewCustom.view_id` are indexed. Details, evidence and status: the [modern schema ledger](../../../docs/diff/modern-schema-rewrite.md#modern-schema-rewrite-ui-and-actions-migration-20261128410000_modern_ui_actions).
