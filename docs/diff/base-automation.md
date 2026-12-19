# Base automation

## Scope

Odoo 20 `base_automation` is the automation-rule engine: rules attached to any
model, the create/write/compute/unlink/message-post/onchange hooks that run
them, the pre- and post-condition domains, the time-based cron, the webhook
entry point and the child server actions.

The rewrite adds `packages/addon-base-automation`: one root entry point,
`packages/addon-base-automation/index.ts`, with `lib/` private. Tests import
only that root file. The package imports no other package, so it is declared in
tier 1 of `.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/base_automation/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-base-automation` and unit-tested; it
does not mean the ORM wiring, views, data, security or DML around it are ported.
`safe_eval` of Python code, ORM writes, the cron transaction, the webhook HTTP
controller, the registry patching and the views are out of scope. Domains are
passed as parsed values: the `repr()`/`safe_eval` round trip of the Char fields
is a gap, and the calendar's `plan_days` is a gap supplied as a callback.

## Method mapping

### Module-level helpers (`models/base_automation.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `DOMAIN_FIELDS_RE` | `23-31` | `extractDomainFieldNames` | **Ported**: the heuristic captures the head field of a triplet; JavaScript's `\w` is ASCII while Python's is Unicode, which does not matter for Odoo field names. |
| `job_log_level` | `34-38` | `jobLogLevel` | **Ported**: error for a non-done status, then warning above 1s, info above 0.1s, debug otherwise. |
| `_keep_to_compute` | `41-54` | none | **Out of scope**: registry compute juggling. |
| `DATE_RANGE` | `57-63` | `addDateRange` | **Ported**: signed relativedelta addition; months clamp the day like dateutil. |
| `DATE_RANGE_FACTOR` | `65-71` | `dateRangeFactor`, `TIME_RANGE_FACTORS` | **Ported**. |
| `TIMEDELTA_TYPES` | `73-79` | `intervalMinutes` | **Ported** as minutes (months count 30 days), used for the cron interval comparison. |
| Trigger tables | `81-112` | `CREATE_TRIGGERS`, `WRITE_TRIGGERS`, `MAIL_TRIGGERS`, `TIME_TRIGGERS`, `CREATE_WRITE_SET` | **Ported**. |
| `CRITICAL_FIELDS`, `RANGE_FIELDS` | `114-116` | `CRITICAL_FIELDS`, `RANGE_FIELDS` | **Ported**. |
| `get_webhook_request_payload` | `119-126` | none | **Out of scope**: HTTP request. |

### `base.automation` fields

| Odoo 20 field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `name`, `description`, `model_id`, `model_name`, `model_is_mail_thread`, `webhook_uuid`, `record_getter`, `log_webhook_calls`, `active`, `last_run` | `134-153`, `244` | none | **Out of scope**: storage. `model_is_mail_thread` is an input of `checkMailTrigger`; `last_run` is an input of `computeTimeSearchPlan`. |
| `action_server_ids` | `141-147` | `actionServerIdsToRemove` | **Ported** for the model-change pruning decision; the One2many storage, copy and context are out of scope. |
| `url` | `148` | `computeAutomationUrl` | **Ported**: `{base_url}/web/hook/{uuid}` for on_webhook, empty otherwise. |
| `trigger` | `161-186` | `AutomationTrigger` and the trigger tables | **Ported** selection values and behavior; labels, views and tracking are out of scope. |
| `trg_selection_field_id` | `187-193` | `computeTrgSelectionFieldId` | **Ported** reset on trigger change; storage is out of scope. |
| `trg_field_ref_model_name` | `194-196` | `computeTrgFieldRefModelName` | **Ported**. |
| `trg_field_ref` | `197-203` | `computeTrgFieldRef` | **Ported** reset; storage is out of scope. |
| `trg_date_id` | `204-210` | `computeTrgDateId` | **Ported** decision; the field search is the caller's. |
| `trg_date_range`, `trg_date_range_mode`, `trg_date_range_type` | `211-224` | `computeTrgDateRangeData`, `onchangeTrgDateRange` | **Ported**. |
| `trg_date_calendar_id` | `225-230` | `keepsTrgDateCalendar` | **Ported** keep/reset predicate; storage is out of scope. |
| `filter_pre_domain` | `231-236` | `computeFilterPreDomain` | **Ported**; the Char `repr` round trip is a gap. |
| `previous_domain` | `237` | `previousDomain` | **Ported** (a copy of filter_domain). |
| `filter_domain` | `238-243` | `computeFilterDomain` | **Ported**; the Char `repr` round trip is a gap. |
| `on_change_field_ids` | `245-252` | `computeOnChangeFieldIds`, `hasTriggerOnchange` | **Ported** decisions; the many2many storage is out of scope. |
| `trigger_field_ids` | `253-258` | `computeTriggerFieldIds`, `checkTriggerFields` | **Ported** decisions; the many2many storage is out of scope. |

### `base.automation` methods

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_trigger` | `155-163` | `checkMailTrigger` | **Ported**: a mail trigger needs a mail-thread model. |
| `_check_action_server_model` | `259-270` | `checkActionServerModel` | **Ported**: the failing action names. |
| `_compute_url` | `272-278` | `computeAutomationUrl` | **Ported**. |
| `_inverse_model_name` | `280-282` | none | **Out of scope**: ORM inverse. |
| `_check_time_trigger` | `284-288` | `checkTimeTrigger` | **Ported**: a time trigger cannot have a negative delay. |
| `_check_trigger_state` | `290-310` | `checkTriggerState` | **Ported** as the first violation in Odoo's order: warnings, on_change code-only, on_unlink no mail actions. |
| `_compute_action_server_ids` | `312-321` | `actionServerIdsToRemove` | **Ported** decision; the unlink commands are the caller's. |
| `_compute_trg_date_id` | `323-328` | `computeTrgDateId` | **Ported** decision; the search is the caller's. |
| `_onchange_trg_date_range_data` | `330-335` | `onchangeTrgDateRange` | **Ported**; Odoo case `test_computed_on_scheduled_action`. |
| `_compute_trg_date_range_data` | `337-348` | `computeTrgDateRangeData` | **Ported**: the `trigger not in 'on_time'` substring quirk included. |
| `_compute_trg_date_calendar_id` | `350-355` | `keepsTrgDateCalendar` | **Ported** predicate. |
| `_compute_trg_selection_field_id` | `357-359` | `computeTrgSelectionFieldId` | **Ported** (always False). |
| `_compute_trg_field_ref` | `361-363` | `computeTrgFieldRef` | **Ported** (always False). |
| `_compute_trg_field_ref_model_name` | `365-379` | `computeTrgFieldRefModelName` | **Ported**. |
| `_compute_previous_domain` | `381-383` | `previousDomain` | **Ported**. |
| `_compute_filter_pre_domain` | `386-392` | `computeFilterPreDomain` | **Ported**. |
| `_compute_filter_domain` | `394-422` | `computeFilterDomain` | **Ported**: a missing specific field resets the domain (the default selector is a falsy empty recordset). |
| `_compute_on_change_field_ids` | `424-427` | `computeOnChangeFieldIds` | **Ported**. |
| `_compute_trigger_field_ids` | `429-432` | `computeTriggerFieldIds` | **Ported**: on_create_or_write is left unchanged. |
| `_compute_trigger` | `434-436` | `computeTrigger` | **Ported** (always False). |
| `_onchange_trigger` | `438-446` | `onchangeTriggerFieldIds` | **Ported**. |
| `_onchange_trigger_or_actions` | `448-473` | `onchangeTriggerWarning` | **Ported** as warning descriptors; the translated texts are the caller's. |
| `_has_trigger_onchange` | `475-479` | `hasTriggerOnchange` | **Ported**. |
| `create` | `481-489` | `FULL_UPDATE` | **Ported** decision: create always updates the cron and registry; the create, the template cache invalidation and the writes are out of scope. |
| `write` | `491-503` | `updateKindsForChangedFields` | **Ported** decision; the write and cache invalidation are out of scope. |
| `unlink` | `505-513` | `FULL_UPDATE` | **Ported** decision; the unlink is out of scope. |
| `copy` | `515-521` | none | **Out of scope**: ORM copy. |
| `action_open_scheduled_action` | `523-534` | none | **Out of scope**: window action and xmlid lookup. |
| `action_rotate_webhook_uuid` | `536-538` | none | **Out of scope**: uuid side effect. |
| `action_view_webhook_logs` | `540-548` | none | **Out of scope**: window action. |
| `_get_trigger_specific_field` | `550-578` | `triggerFieldSelector` | **Ported** as search criteria; the field search is the caller's. |
| `_prepare_loggin_values` | `580-592` | none | **Out of scope**: logging values. |
| `_execute_webhook` | `594-637` | none | **Out of scope**: safe_eval of `record_getter`, ir.logging and the HTTP payload. |
| `_update_cron` | `639-663` | `cronIntervalForAutomations`, `cronWriteValues` | **Ported** decisions: active flag and shrink-only interval; the lock, search and cron write are out of scope. |
| `_update_registry` | `665-671` | none | **Out of scope**: registry hooks. |
| `_get_actions` | `673-683` | `getActionsSearchDomain` | **Ported** domain; the sudo search and context are out of scope. |
| `_get_eval_context` | `685-702` | none | **Out of scope**: safe_eval context. |
| `_get_cron_interval` | `704-719` | `cronIntervalForAutomations` | **Ported**. |
| `_filter_pre` | `721-731` | `planFilter` | **Ported** decision: evaluate only when the domain is set and records exist, feedback flag; the safe_eval and record filtering are the caller's. |
| `_filter_post` | `733-734` | `planFilter` | **Ported** via the export-domain logic. |
| `_filter_post_export_domain` | `736-747` | `planFilter` | **Ported** decision including the returned domain. |
| `_add_postmortem` | `749-757` | none | **Out of scope**: exception context. |
| `_process` | `759-823` | `planAutomationProcess`, `executionOrder` | **Ported** decisions: de-duplication, in-place versus copied done state, watched-field filtering, action-then-record order; the action `run()`, contexts, postmortem and stopwatch logging are out of scope. |
| `_check_trigger_fields` | `825-842` | `checkTriggerFields` | **Ported**: no watched fields or a create means all modified; otherwise only present, changed watched fields count. Odoo case `test_04_on_create_or_write_differentiate` (an empty write does not trigger). |
| `_register_hook` | `844-1055` | `hooksForTrigger`, `mailTriggerForMessage`, `shouldSkipMessageAutomation` | **Ported** decisions: which method each trigger patches (deduplicated per model), the mail trigger choice and the skipped message cases. The monkey patching, the onchange method registration and the registry are out of scope. |
| `_unregister_hook` | `1057-1065` | `PATCHED_METHOD_NAMES` | **Ported** names; the delattr loop is out of scope. |
| `_get_calendar` | `1067-1070` | none | **Out of scope**: ORM getter and override seam. |
| `_check` | `1072-1075` | none | **Out of scope**: deprecated cron wrapper. |
| `_search_time_based_automation_records` | `1077-1158` | `computeTimeSearchPlan`, `filterCalendarRecords` | **Ported** the date/datetime windows (date vs datetime bounds, before/after sign, month clamping, date_automation_last fallback with `today()`) and the calendar comparison with per-calendar caching. **Gap**: the safe_eval of filter_domain, the ORM search and `resource.calendar.plan_days` (supplied as a callback) are the caller's. Odoo case `test_search_time_based_automation_records_with_no_working_days`. |
| `_cron_process_time_based_actions` | `1160-1202` | none | **Out of scope**: cron locking, commit/rollback, error aggregation and last_run writes; it consumes the ported search plan. |

### `ir.actions.server` and `ir.cron` (`models/ir_actions_server.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `usage` selection_add | `14-16` | `AUTOMATION_ACTION_USAGE` | **Ported** value; the ondelete is storage. |
| `base_automation_id` | `17` | none | **Out of scope**: storage. |
| `_warning_depends` | `19-24` | `automationWarningDepends`, `AUTOMATION_WARNING_DEPENDS` | **Ported**. |
| `_get_warning_messages` | `26-38` | `automationModelMismatchWarning` | **Ported** for the added warning; the super warnings are the caller's. |
| `_get_children_domain` | `40-43` | `getChildrenDomain`, `AUTOMATION_CHILD_LEAF` | **Ported**: the base domain is a flat conjunction (`odoo/addons/base/models/ir_actions.py:797-804`), so appending the leaf is exactly `Domain.__and__`. |
| `_compute_available_model_ids` | `45-52` | `computeAvailableModelIds` | **Ported** for the rule-based narrowing; the super compute (readable models) is the caller's. |
| `_get_eval_context` | `54-61` | none | **Out of scope**: safe_eval context, json scriptsafe and the request payload. |
| `action_open_automation` | `63-71` | `openAutomationAction` | **Ported** action values. |
| `IrCron.action_open_automation` | `74-78` | `openAutomationAction` | **Ported** through the same action values; the delegation itself is out of scope. |

## Odoo tests consulted

| Odoo test | What it pins | Rewrite test |
| --- | --- | --- |
| `test_01_on_create_or_write` | trg_field_ref and its model name stay empty for on_create_or_write | `trigger-fields.test.ts` |
| `test_04_on_create_or_write_differentiate` | an empty write does not trigger because no watched field is in the old values | `execution.test.ts` |
| `test_scheduled_action_updates_for_timebased_automations` | cron interval 12 then 6 minutes, shrink-only, deactivate at the end | `time-range.test.ts` |
| `test_computed_on_scheduled_action` | a negative delay is negated and toggles the mode only on on_time | `time-range.test.ts` |
| `test_search_time_based_automation_records_with_no_working_days` | a calendar without working days keeps no record | `time-search.test.ts` |
