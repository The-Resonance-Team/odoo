# Event CRM

## Scope

Odoo 20 `event_crm` turns event registrations into CRM leads: the
`event.lead.rule` configuration and filtering, the registration-to-lead value
computation (contact, description, UTM, grouping), the generation flow
(per attendee and per order), the background `event.lead.request` batching,
the lead window actions and the merge extensions.

The rewrite adds `packages/addon-event-crm`: one root entry point,
`packages/addon-event-crm/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-event-crm` sits in tier 4, above `addon-event` and `addon-crm` (tier 3),
whose registration, contact and partner helpers it imports, and above
`addon-mail` (tier 2) for the shared `Domain` type.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/event_crm/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-event-crm` and unit-tested; it does
not mean the ORM wiring, views, data, security or DML around it is ported. A
recordset is a list in the port and the caller loops. Searches, `literal_eval`,
domain evaluation, the cron trigger, commits, unlinks, mail and UTM writes stay
in the caller; where a decision needs one of them, the port takes its result as
an input or returns the domain to apply.

## Method mapping

### `event.lead.rule` (`models/event_lead_rule.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and defaults | `70-111` | `computeLeadRuleDefaults` | **Ported** for the defaults: active, per attendee, triggered at creation, lead type from `crm.group_use_lead`. Storage is the database schema's. No direct Odoo test; `tests/common.py:15-44` creates rules with those values. |
| `_onchange_lead_sales_team_id` | `113-116` | `onchangeLeadSalesTeamId` | **Ported**: a team with a salesperson replaces it, otherwise the value is kept. No Odoo test. |
| `_run_on_registrations` | `118-196` | `planRuleRegistrations`, `getLeadGrouping`, `getLeadValues`, `planRuleLeadValues` | **Partly ported**: the duplicate check and per-rule filtering (:150-170), the grouping (:172-174) and the values for attendee rules and order groups (:176-194) are composed by `planRuleLeadValues`. **Out of scope**: the searches, `crm.lead.create` and the update branch (:184-191), which needs an existing group lead that the event-only grouping never returns (it comes from `event_sale`). |
| `action_execute_rule` | `198-200` | none | **Out of scope**: event search and action call. |
| `_filter_registrations` | `202-229` | `filterRegistrations` | **Ported**: registration domain first (empty domain and `'[]'` skipped), then company when set, then event or event type with OR between them. `literal_eval` and `filtered_domain` are the caller's: the parsed domain is an input and, without an evaluator, returned as `pendingDomain` (documented gap). Evidence: `tests/test_event_crm_flow.py:73-105` (`test_event_crm_flow_batch_create`, the `@test.example.com` filter) and `:225-...` (`test_order_rule_duplicate_lead`, two rules, one matching). |

### `event.registration` (`models/event_registration.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `lead_ids`, `lead_count` fields | `12-16` | none | **Out of scope**: storage. |
| `_compute_lead_count` | `18-21` | `computeRegistrationLeadCount` | **Ported**: the length of the lead recordset read with `active_test: False`; the caller supplies that recordset. |
| `create` | `23-34` | `planLeadGeneration` | **Out of scope** as an ORM create; its trigger decision is ported `planLeadGeneration`. |
| `action_view_leads` | `36-50` | `prepareLeadAction`, `registrationLeadActionDomain` | **Ported** for the action shape: domain, merged context forcing `active_test: False`, form view with `res_id` for one lead, list-first sorted views otherwise. `_for_xml_id` and the context string parse are the caller's. |
| `write` | `52-84` | `planLeadUpdates` | **Partly ported**: the lead synchronization decisions (:65-75) and the state trigger selection (:78-82, also covered by `planLeadGeneration`). **Out of scope**: the write, `flush_all` and the `sudo` context. Evidence: `tests/test_event_crm_flow.py:107-143` (`test_event_crm_flow_batch_update`). |
| `_load_records_create`, `_load_records_write` | `86-94` | none | **Out of scope**: import-mode context and ORM. |
| `_apply_lead_generation_rules` | `96-117` | `planLeadGeneration` | **Ported**: without explicit rules the searched triggers are create plus confirm/done when open/done registrations exist; create rules run on all registrations, confirm on open, done on done. The rule search and lead accumulation are the caller's. Evidence: `tests/test_event_crm_flow.py:205-223` (`test_event_crm_trigger_done`). |
| `_update_leads` | `119-183` | `planLeadUpdates` | **Ported** for the decision: attendee leads follow changed contact and description fields (a partner change first copies the registration's contact fields into the written values), order leads are touched only by a partner change; the resulting writes are returned. The writes, flush and `active_test` filtering are the caller's. Evidence: `tests/test_event_crm_flow.py:107-143` and `tests/test_crm_lead_merge.py:14-58`. |
| `_get_lead_values` | `185-211` | `getLeadValues` | **Ported**: rule configuration, event, registration ids, first UTM values, contact values and participant description. Evidence: `tests/common.py:63-118` (`assertLeadConvertion`) and `tests/test_event_crm_flow.py:73-105`. |
| `_get_lead_contact_values` | `213-278` | `getLeadContactValues` | **Ported**: the first non-public partner is kept only for a single registration whose email and phone still match it; the partner values are prepared, the registration fills what the partner lacks; without a partner the registration contact values are used and the language is empty. `email_normalize` and `_phone_format` are caller-provided callbacks defaulting to the raw value (documented gap). Evidence: `tests/test_event_crm_flow.py:175-203` (`test_event_crm_flow_per_attendee_single_wpartner`: same normalized email, formatted phone, other email/phone dropping the partner) and `:145-173` (no partner). |
| `_get_lead_description` | `280-299` | `getLeadDescription` | **Ported**: prefix, `<br/>`, then an ordered or unordered list of lines. Evidence: `tests/common.py:63-118` asserts every registration value appears and no `False` does. |
| `_get_lead_description_registration` | `301-308` | `getLeadDescriptionRegistration` | **Ported**: name, partner name or email, then non-empty email and phone joined by a dash, then the suffix; the interpolated values are escaped like `markupsafe.Markup`. |
| `_get_lead_tracked_values` | `310-328` | `getLeadTrackedValues` | **Ported**: the union of contact and description fields, converted per field type. Field types are the caller's model metadata. |
| `_get_lead_grouping` | `330-366` | `getLeadGrouping` | **Ported**: grouped by event then create date preserving order, intersected with each rule's registrations and sorted by id; in the event-only flow there is never an existing lead to update. |
| `_get_lead_contact_fields` | `372-377` | `getLeadContactFields` | **Ported**: name, email, phone, partner_id. |
| `_get_lead_description_fields` | `379-384` | `getLeadDescriptionFields` | **Ported**: name, email, phone. |
| `_find_first_notnull` | `386-390` | `findFirstNotNull` | **Ported**: the first Python-truthy value, null where Odoo returns False. Relational values are ids in the port. |
| `_convert_value` | `392-398` | `convertRegistrationValue` | **Ported**: many2one to id, many2many/one2many to id lists, anything else unchanged. |

### `event.event` (`models/event_event.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `lead_ids`, `lead_count` fields | `11-15` | none | **Out of scope**: storage. |
| `_compute_lead_count` | `17-25` | `computeEventLeadCount` | **Ported**: the read_group counts by event, zero when absent, over the `active_test: False` search the caller runs. |
| `action_view_leads` | `27-41` | `prepareLeadAction`, `eventLeadActionDomain` | **Ported** for the action shape, like the registration action. |
| `action_generate_leads` | `43-82` | `planEventLeadGeneration`, `computeLeadGenerationNotification` | **Ported** for the decisions: only event managers may run it (Error with Odoo's message; Odoo raises UserError), a count at or below the batch size runs synchronously, above it creates a request, and the three notification messages. The searches, request create and cron trigger are the caller's. Evidence: `tests/test_event_crm_flow.py:36-71` (`test_action_generate_leads`, batch size patched to 4). |

### `event.lead.request` (`models/event_lead_request.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields, order and batch size | `16-27` | `REGISTRATIONS_BATCH_SIZE` | **Ported** as the constant 200; storage is the schema's. |
| `_uniq_event` constraint | `29-32` | `EVENT_LEAD_REQUEST_UNIQUE_EVENT_MESSAGE` | **Ported** as the message only; the constraint is the schema's. |
| `_cron_generate_leads` | `34-79` | `planLeadRequestCron`, `planLeadRequestBatch` | **Ported** for the batching: the first `job_limit` requests by id, each processing non draft/cancel registrations of its event above the processed id, id ascending, limited to the batch size; a short batch fulfils the request, a full one stores the last id; the cron re-triggers while a request is unfinished and fulfilled requests are unlinked by the caller. Commits are out of scope. Evidence: `tests/test_event_crm_flow.py:36-71` (4 leads on the first run, the fifth on the second). |

### `event.question.answer` (`models/event_question_answer.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_add_rule_button` | `7-20` | `prepareQuestionAnswerRuleAction` | **Ported** for the context: default name, current user and the registration filter on the question and answer ids. The `_for_xml_id` lookup and action write are the caller's. Evidence: `tests/test_event_crm_http.py:9-...` creates a rule from the button and expects a lead for a matching registration. |

### `crm.lead` (`models/crm_lead.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and `registration_count` | `10-19` | none | **Out of scope**: storage; the count is below. |
| `_compute_registration_count` | `21-24` | `computeRegistrationCount` | **Ported**: the length of the registration recordset. |
| `_merge_dependences` | `26-32` | `computeMergedRegistrationIds` | **Partly ported**: the registration ids to link, deduplicated like the many2many `(4, id)` commands; the write is the caller's. Evidence: `tests/test_crm_lead_merge.py:60-...` (`test_merge_method_dependencies` merges registration_ids). |
| `_merge_get_fields` | `34-35` | `getLeadMergeFields` | **Ported**: the parent fields plus `event_lead_rule_id` and `event_id`. |

The `crm.lead._prepare_values_from_partner` helper used by
`_get_lead_contact_values` (`crm_lead.py:639-678`) is ported as
`prepareValuesFromPartner` in the same package, reusing `addon-crm`'s address,
contact-name and partner-name helpers; the `res.lang` lookup for `lang_id` is
the caller's.

## Gaps and unknowns

- Domain evaluation (`filtered_domain`) is not implemented: callers either provide
  a matcher or receive the parsed domain. `literal_eval` of the Text field is the
  caller's.
- `tools.email_normalize` and `_phone_format` are not implemented; the contact
  comparison uses raw values unless the caller injects them.
- The order-based update branch of `_run_on_registrations` is unreachable in
  `event_crm` alone (it needs `event_sale`'s grouping) and is not ported there;
  `planLeadUpdates` covers the write-synchronization updates instead.
- Mail templates, views, assets, tours, security and the cron data are out of scope.
