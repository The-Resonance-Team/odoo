# Data Recycle

## Scope

Odoo 20 `data_recycle` is a productivity addon that finds records matching a
rule and lists them as suggestions to archive or delete. A rule is a stored
domain plus an optional time field with a delta, runs manually or
automatically, and notifies configured users periodically. The addon also
computes a display name and company for each suggestion and validates the
suggestions in bulk.

The rewrite adds `packages/addon-data-recycle`: one root entry point,
`packages/addon-data-recycle/index.ts`, with `lib/` private. Tests import only
that root file. `addon-data-recycle` is declared in tier 3 of
`.dependency-cruiser.cjs`, above `addon-mail` (tier 2), mirroring the Odoo
manifest dependency `depends: ['mail']`; the pure port itself imports no
package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/data_recycle/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-data-recycle` and unit-tested; it
does not mean the ORM wiring, views, data, cron or DML around it are ported.

## Method mapping

### `data_recycle.model` (`models/data_recycle_model.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and their defaults | `24-70` | `RECYCLE_MODEL_DEFAULTS` | **Ported** for the defaults (`manual`, `unlink`, delta `1` months, notify `1` weeks); storage and the many2many domain are out of scope. |
| `_check_notif_freq` SQL constraint | `72-75` | none | **Out of scope**: database constraint. |
| `_check_recycle_action` | `77-81` | `checkRecycleAction` | **Ported**: archiving requires the target model's `active` field, with Odoo's exact message; the field lookup is the caller's `hasActiveField`. |
| `_onchange_recycle_mode` | `83-92` | `onchangeRecycleMode` | **Ported**: automatic mode returns the exact warning title and message, otherwise nothing. |
| `_compute_domain` | `94-96` | `computeRecycleDomain` | **Ported**: the filter always resets to `'[]'`. |
| `_compute_name` | `98-103` | `computeRecycleModelName` | **Ported**: a truthy name is kept, otherwise the `ir.model` label or `''`. |
| `_compute_records_to_recycle_count` | `105-112` | none | **Out of scope**: `_read_group` and the count storage. |
| `_cron_recycle_records` | `114-116` | none | **Out of scope**: cron trigger, batch commits and the notification send; it composes the ported plan and notification functions. |
| `_recycle_records` | `118-181` | `buildRecycleRuleDomain`, `planRecycleSearch`, `planRecycleRecords`, `splitEvery`, `DR_CREATE_STEP_AUTO`, `DR_CREATE_STEP_MANUAL` | **Ported** for the domain (`130-137`, empty or `'[]'` domain is the true domain, time condition is `field <= now - delta` with date/datetime branch and relativedelta clamping), the archived-records search flag (`138-140`), the set difference and creation list (`143-159`), the automatic-versus-manual branch (`161-177`) and the batch sizes (`15-16`, `165-181`). **Out of scope**: flush, searches, creates, `action_validate`, unlinks and commits. |
| `_notify_records_to_recycle` | `183-199` | `computeNotifyDelta`, `isNotificationDue` | **Ported**: manual rules only (the caller's search), needs users and a frequency, a never-notified rule is due, otherwise `last_notification + delta < now` strictly. **Out of scope**: the search, the `last_notification` write and the send. |
| `_send_notification` | `201-225` | `computeNotificationCutoff`, `selectNotificationPartnerIds` | **Ported** for the cutoff `Date.today() - delta` (`203`) and the empty-partner decision when no suggestion was created (`208`). **Out of scope**: `search_count`, the mail menu, QWeb rendering and `mail.thread.message_notify` (`204-225`). |
| `write` | `227-230` | `shouldUnlinkRecycleRecordsOnWrite` | **Ported** for the decision: writing a falsy `active` drops the suggestions. **Out of scope**: the search and unlink. |
| `open_records` | `232-236` | `buildOpenRecordsContext` | **Ported** for the context merge (`dict(context, searchpanel_default_recycle_model_id=id)`); the xml-id lookup, `literal_eval` and opening the action are the caller's. |
| `action_recycle_records` | `238-242` | `shouldOpenRecordsAfterRecycle` | **Ported** for the decision: manual mode opens the suggestions after running. **Out of scope**: the recycle call and the action return. |
| `refresh_recycle_records` | `244-260` | `planRefreshRecycleAction` | **Ported** for the context handling: a falsy `recycle_model_id` is not written, the selection is kept, the target is `main`. **Out of scope**: the search/recycle call and the xml-id lookup. |

### `data_recycle.record` (`models/data_recycle_record.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and related fields | `13-21` | none | **Out of scope**: storage, related fields and the company many2one. |
| `_get_company_id` | `23-28` | `getRecycleRecordCompanyId` | **Ported**: the record's company when the model has a `company_id` field, otherwise an empty company (`null`). |
| `_compute_name` | `30-38` | `computeRecycleRecordName` | **Ported**: the original display name, `'Undefined Name'` when it is empty, `'**Record Deleted**'` when the original is gone. Odoo case: `test_data_recycle.py` `test_recycle_flow`. |
| `_compute_company_id` | `40-48` | `computeRecycleRecordCompanyId` | **Ported**: the original's company through `_get_company_id`, an empty company when the original is gone. |
| `_original_records` | `50-64` | `groupRecordIdsByModel` | **Ported** for the grouping: records without a model are skipped, ids are appended per model in input order with duplicates, model order is first appearance. **Out of scope**: `browse`, `exists`, `sudo` and `active_test=False`. |
| `action_validate` | `66-84` | `planRecycleValidation` | **Ported** for the selection: every suggestion is consumed, a live original is grouped per model into archive or unlink by the rule action, a deleted original is only consumed. **Out of scope**: `action_archive`, `unlink` and the suggestion unlink. Odoo cases: `test_recycle_archive`, `test_recycle_unlink`. |
| `action_discard` | `86-87` | none | **Out of scope**: a single `write({'active': False})`. |
| `action_undiscard` | `89-90` | none | **Out of scope**: a single `write({'active': True})`. |

Odoo's `tests/test_data_recycle.py` is ORM integration: the pure expectations
it establishes are mirrored at the function level (`test_recycle_domain`,
`test_recycle_record_removed_when_no_longer_matching`, `test_recycle_archive`,
`test_recycle_unlink`, `test_recycle_notification`, `test_recycle_flow`).
`test_include_archived` is the caller's search context and is out of scope.

## Intentional differences

- Recordsets and records become plain ids and values. The caller resolves the
  original records (`browse`/`exists`/`sudo`) and performs the archive, unlink
  and suggestion writes.
- An empty `res.company` recordset is `null`. A missing original record is
  `null` for the company and the deleted marker for the name.
- `idsToRemove` is the Python set difference kept in existing-record order for
  determinism; Odoo's set order is arbitrary. `resIdsToCreate` keeps the
  search order, as Odoo's list comprehension does.
- The stored domain is parsed by a restricted `ast.literal_eval`: strings,
  numbers, booleans, `None`, lists and tuples. A bare three-item leaf is
  normalized to one condition and the literal `True` is the true domain; the
  false domain and non-literal nodes (dicts, sets, calls) are not represented
  and raise.
- The action context is passed already parsed, as in `addon-project-account`;
  `literal_eval` is the caller's.
- A `date` time field yields a `'YYYY-MM-DD'` bound and any other type a
  `'YYYY-MM-DD HH:MM:SS'` bound. Odoo passes date/datetime objects and the ORM
  serializes them.
- Python truthiness is kept: a zero delta or empty unit skips the time
  condition, a zero `recycle_model_id` is not written, and a zero frequency
  blocks the notification.

## Unknown

- The search semantics behind `include_archived` (`active_test=False`) and the
  ordering of the target model search: the caller's.
- The mail notification: menu reference, QWeb template values, recipients'
  delivery and the `Data to Recycle` subject.
- `_read_group` counts, cron scheduling and the transaction/commit behavior of
  the automatic branch.