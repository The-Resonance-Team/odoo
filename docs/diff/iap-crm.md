# IAP CRM

## Scope

Odoo 20 `iap_crm` is the auto-installed bridge between `iap_mail` and `crm`
(`__manifest__.py:8-13`). The whole Python side is `models/crm_lead.py`,
13 lines: it adds the `reveal_id` char field to `crm.lead` and appends that
field to `_merge_get_fields`. The addon has no views, no JavaScript, no data
and no tests.

The rewrite's storage already exists: `CrmLeadIapCrm.revealId` in
`packages/pkg-db/prisma/models/iap_crm/sidecars.prisma` carries the
`reveal_id` sidecar column and an index (ADR 0006). Storage is not behavior.
This slice adds the pure behavior in `packages/addon-iap-crm`: one root entry
point, `packages/addon-iap-crm/index.ts`, with `lib/` private. Tests import
only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-iap-crm` sits in tier 4, above `addon-crm` and `addon-iap-mail`
(tier 3), matching the manifest's `depends`; the package imports no addon
because its functions take plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/iap_crm/` unless stated otherwise). Line numbers are
that checkout's.

"Ported, verified" means the pure body is in `addon-iap-crm` and the cited
unit test asserts it; it does not mean the ORM wiring, merge workflow, storage
or DML around it is ported.

## Method mapping

### `crm.lead` (`models/crm_lead.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_inherit = 'crm.lead'` | `7-8` | none | **Out of scope**: model inheritance. The extension is expressed as plain helpers instead. |
| `reveal_id = fields.Char(string='Reveal ID', index='btree_not_null')` | `10` | `REVEAL_ID_FIELD` | **Ported, verified** for the metadata: char type, `Reveal ID` label, `btree_not_null` index mode and the null default. Evidence: `tests/reveal.test.ts`. The column and index are storage (`CrmLeadIapCrm.revealId`). iap_crm ships no Odoo tests; expectations derive from the source. |
| `_merge_get_fields` | `12-13` | `getMergeFields` | **Ported, verified**: `super()._merge_get_fields() + ['reveal_id']`; the base list is the caller's, the append preserves order, keeps a duplicate and does not mutate the input. Evidence: `tests/reveal.test.ts`. iap_crm ships no Odoo tests; expectations derive from the source. |
| merged `reveal_id` value (`_merge_data` -> `_get_first_not_null`) | `crm/models/crm_lead.py:1460-1508` | `mergeRevealId` | **Ported, verified** as the consequence of the field-list entry: a char field takes the first truthy value in recordset order, or False (null); an empty string is skipped and a whitespace-only string is kept. Evidence: `tests/reveal.test.ts`. This is crm's generic merge rule, not iap_crm code. |

## Gaps

- **Merge workflow**: `merge_opportunity`, `_merge_opportunity`, the writes of
  `_merge_data`, `_merge_dependences`, `_merge_followers`,
  `_merge_log_summary` and the unlink of the tail opportunities are not
  ported (`addon-crm` marks merge out of scope). Only the field-list entry and
  the resulting value decision are expressed here.
- **Storage**: the `crm_lead.reveal_id` column and its index are the
  `CrmLeadIapCrm` sidecar in `pkg-db`, not behavior of this package. Odoo's
  `btree_not_null` is a partial index (`WHERE reveal_id IS NOT NULL`); the
  Prisma sidecar declares a plain `@@index([revealId])`, so the index predicate
  differs. That is a storage detail, recorded here rather than changed in this
  slice.
- **Reveal request creation and callbacks**: the IAP `reveal` service, credit
  handling and the addons that write `reveal_id` (`crm_iap_enrich`,
  `crm_iap_mine`, `website_crm_iap_reveal`) are other addons, out of scope.
- **Views, i18n and manifest**: the addon has no views or JS; its translations
  and the `auto_install` dependency graph stay with the caller and packaging.

## Unknown

- Runtime parity with Odoo: no differential run. iap_crm ships no tests, so
  expected values come from the source only.
- The effect of a duplicate `reveal_id` in the merge field list:
  `getMergeFields` reproduces the list concatenation, but the merge loop is not
  ported, so what the duplicate does to the merged data is not established.
- Recordset ordering during a merge (`_sort_by_confidence_level`): the caller
  orders the leads, and `mergeRevealId` only follows the given order.

## Intentional differences

- Odoo `False` is `null`: `mergeRevealId` returns `null` where
  `_get_first_not_null` returns `False`.
- The field metadata is a plain immutable object instead of an ORM field; field
  registration is the caller's.
