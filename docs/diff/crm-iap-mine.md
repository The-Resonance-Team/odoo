# CRM IAP lead mining

## Scope

Odoo 20 `crm_iap_mine` ("Lead Generation", version 1.2) depends on `iap_crm`
and `iap_mail`. Its Python side is seven model files, 511 lines in the pinned
checkout: `crm_iap_lead_mining_request.py` 316, `crm_iap_lead_helpers.py` 64,
`crm_iap_lead_industry.py` 42, `crm_iap_lead_role.py` 23,
`crm_iap_lead_seniority.py` 23, `crm_lead.py` 24 and
`crm_iap_lead_industry_division.py` 19. The addon also ships seed CSVs, a mail
template, an ir.sequence, views, access rules, settings, menus, translations and
two static JavaScript files (a webclient patch and tour steps).

This slice ports the pure, database-free behavior into
`packages/addon-crm-iap-mine`: one root entry point,
`packages/addon-crm-iap-mine/index.ts`, with `lib/` private and tests importing
only that root file (packages/README.md).

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-crm-iap-mine` sits in tier 4, above `addon-crm` (tier 3), whose entry
point exports the shared sales-team keep-or-replace decision (`computeTeamId`)
that the lead mining team compute reuses.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/crm_iap_mine/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-crm-iap-mine` and unit-tested; it does
not mean the ORM wiring, searches, RPC, mail, sequences, views or DML around it
are ported.

## Method mapping

### `crm.lead` (`models/crm_lead.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_inherit = 'crm.lead'` | `8` | none | **Out of scope**: model inheritance. |
| `lead_mining_request_id` (Many2one) | `10` | `LEAD_MINING_REQUEST_FIELD` | **Gap** (storage): the column and relation; the constant is only the field name used by the merge list. |
| `_merge_get_fields` | `12-13` | `mergeGetFields` | **Ported, verified** (`tests/crm-lead.test.ts`): the base list plus `lead_mining_request_id`, order preserved. |
| `action_generate_leads` | `16-24` | `actionGenerateLeads` | **Ported, verified**: the English msgid name and the action dict; translation stays in the caller. |

### `crm.iap.lead.helpers` (`models/crm_iap_lead_helpers.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_notify_no_more_credit` | `9-30` | `shouldNotifyNoCredit`, `buildNoCreditEmailValues` | **Ported, verified** for the `ir.config_parameter` guard and the `email_to` values; the mail template send, iap account lookup and config write are out of scope. |
| `lead_vals_from_response` | `32-53` | `leadValsFromResponse` | **Ported, verified**: Odoo `test_mine_wcompany` values (name, type, team, user, tags, reveal id, partner name, phone, street, website, zip, city, country, state) plus the fallbacks. |
| `_find_state_id` | `60-65` | `findStateId` | **Ported, verified**: the search stays in the caller, which passes the state candidates. |

### `crm.iap.lead.industry` (`models/crm_iap_lead_industry.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields `name`, `sic_group`, `division_id`, `color`, `sequence`, `_order` | `13-25` | none | **Gap** (storage): model schema, required/relational constraints and ordering. |
| `_name_uniq` | `27-30` | `uniqueNameViolation`, `INDUSTRY_NAME_UNIQUE_MESSAGE` | **Ported, verified** as the pure check; the SQL `unique (name)` constraint is storage. |
| `_compute_display_name` | `34-42` | `computeIndustryDisplayName` | **Ported, verified**: plain name, or two `textwrap.shorten(width=40, placeholder="...")` results joined by `" \t--"` and `"--"` under `formatted_display_name`. |

### `crm.iap.lead.industry.division` (`models/crm_iap_lead_industry_division.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields `name`, `code`, `sequence`, `_order` | `10-14` | none | **Gap** (storage). |
| `_name_uniq` | `16-19` | `uniqueNameViolation`, `INDUSTRY_DIVISION_NAME_UNIQUE_MESSAGE` | **Ported, verified** as the pure check. |

### `crm.iap.lead.role` (`models/crm_iap_lead_role.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields `name`, `reveal_id`, `color` | `12-14` | none | **Gap** (storage). |
| `_name_uniq` | `16-19` | `uniqueNameViolation`, `ROLE_NAME_UNIQUE_MESSAGE` | **Ported, verified** as the pure check. |
| `_compute_display_name` | `21-23` | `computeRoleDisplayName` | **Ported, verified**: `(name or '').replace('_', ' ').title()`. |

### `crm.iap.lead.seniority` (`models/crm_iap_lead_seniority.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields `name`, `reveal_id` | `12-13` | none | **Gap** (storage). |
| `_name_uniq` | `15-18` | `uniqueNameViolation`, `SENIORITY_NAME_UNIQUE_MESSAGE` | **Ported, verified** as the pure check. |
| `_compute_display_name` | `21-23` | `computeSeniorityDisplayName` | **Ported, verified**: `(name or '').replace('_', ' ').title()`. |

### `crm.iap.lead.mining.request` (`models/crm_iap_lead_mining_request.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_name`, `_description` | `22-23` | none | **Out of scope**: model registration. |
| `_default_lead_type` | `25-29` | `defaultLeadType` | **Ported, verified**: `lead` with `crm.group_use_lead`, else `opportunity`. |
| `_default_country_ids` | `31-32` | `defaultCountryIds` | **Ported, verified**: the company country, empty when unset. |
| `name` | `34` | `LEAD_MINING_DEFAULTS.requestName` | **Ported** default `New`; `ir.sequence.next_by_code` is out of scope. **Gap** (storage). |
| `state` | `35` | `LEAD_MINING_STATE_SELECTION`, `LEAD_MINING_DEFAULTS.state` | **Ported, verified** selection and default; **Gap** (storage). |
| `lead_number` | `38` | `LEAD_MINING_DEFAULTS.leadNumber`, `MAX_LEAD` | **Ported** default 3 and the 200 cap; **Gap** (storage). |
| `error_type` | `39-42` | `LEAD_MINING_ERROR_TYPE_SELECTION` | **Ported** selection; **Gap** (storage). |
| `lead_type` | `46` | `LEAD_MINING_LEAD_TYPE_SELECTION`, `defaultLeadType` | **Ported** selection and default; **Gap** (storage). |
| `team_id` | `47-49` | `computeMiningTeamId`, `teamDomainForLeadType` | **Ported, verified** for the keep-or-replace compute and the search domain; the search, store and domain attribute are out of scope. |
| `user_id`, `tag_ids`, `lead_ids` | `50-52` | none | **Gap** (storage); the current-user default is the caller's. |
| `lead_count` | `53` | `computeLeadCounts` | **Ported, verified** for the read_group count. |
| `filter_on_size`, `company_size_min`, `company_size_max`, `country_ids`, `state_ids`, `available_state_ids`, `industry_ids` | `56-62` | `LEAD_MINING_DEFAULTS`, `availableStateIds`, `onchangeAvailableStateIds` | **Ported, verified** for the defaults, the state whitelist compute and the state onchange; the many2many storage and the one2many compute wiring are **Gap** (storage) / out of scope. |
| `lead_credits` | `65` | `computeLeadCreditsMessage` | **Ported, verified** through `_compute_tooltip`. |
| `_compute_tooltip` | `68-76` | `computeLeadCreditsMessage` | **Ported, verified**: `CREDIT_PER_COMPANY * lead_number` credits, `lead_number` companies, English msgid. |
| `_compute_lead_count` | `78-87` | `computeLeadCounts` | **Ported, verified**: per-request counts in input order, 0 when absent. |
| `_compute_team_id` | `89-102` | `computeMiningTeamId`, `teamDomainForLeadType` | **Ported, verified**: no user keeps the team, member/leader keeps it, else the resolved default; the default search is the caller's. |
| `_compute_available_state_ids` | `104-126` | `availableStateIds`, `STATES_FILTER_COUNTRIES_WHITELIST` | **Ported, verified**: states are offered only for the whitelisted country codes (`AR, AU, BR, CA, IN, MY, MX, NZ, AE, US`, from `addons/iap/tools/iap_tools.py:53`). |
| `_onchange_available_state_ids` | `128-132` | `onchangeAvailableStateIds` | **Ported, verified**: selected states whose origin (or own id) is no longer available are removed. |
| `_onchange_lead_number` | `134-139` | `onchangeLeadNumber` | **Ported, verified**: clamp to 1..200. |
| `_onchange_country_ids` | `141-143` | `onchangeCountryIds` | **Ported, verified**: clears states. |
| `_onchange_company_size_min` | `145-150` | `onchangeCompanySizeMin` | **Ported, verified**: at least 1, at most the max. |
| `_onchange_company_size_max` | `152-155` | `onchangeCompanySizeMax` | **Ported, verified**: never below the min. |
| `get_empty_list_help` | `157-165` | `getEmptyListHelp`, `EMPTY_LIST_HELP` | **Ported, verified**: the help when it has content, else the title/subtitle HTML (the base hook returns the help unchanged). |
| `_prepare_iap_payload` | `167-189` | `prepareIapPayload` | **Ported, verified**: per-country selected state codes, optional size and SIC groups. |
| `_perform_request` | `191-224` | `classifyMiningResponse` | **Ported, verified** for the branches Odoo tests assert (`test_mine_error_credit`: credits + error; `test_mine_error_no_result`: no_result, state unchanged); the account token, db uuid, reveal ids, RPC and the exception-to-UserError wrapper are out of scope. |
| `_iap_contact_mining` | `226-228` | `iapContactMiningEndpoint` | **Ported, verified**: `reveal.endpoint` (or the default) plus `/api/dnb/1/search_by_criteria`; `iap_jsonrpc` is out of scope. |
| `_create_leads_from_response` | `230-256` | `miningLeadVals`, `enrichmentTemplateValues` | **Ported, verified** for the lead vals and the template values; the country search, `create`, and `message_post_with_source` are out of scope. |
| `_lead_vals_from_response` | `258-263` | `miningLeadVals` | **Ported, verified**: helper vals plus `lead_mining_request_id`. |
| `action_draft` | `265-268` | `resetToDraft` | **Ported, verified**: name `New`, state `draft`. |
| `action_submit` | `270-298` | `computeSubmitOutcome`, `buildReopenModalAction` | **Ported, verified** for the result/modal/reload branches and the modal action dict; the sequence and window-action lookups are out of scope. |
| `action_get_lead_action` | `300-304` | `miningActionDomain` | **Ported, verified** domain; the action xmlid lookup is out of scope. |
| `action_get_opportunity_action` | `306-310` | `miningActionDomain` | **Ported, verified** domain; the action xmlid lookup is out of scope. |
| `action_buy_credits` | `312-317` | none | **Out of scope**: the IAP credits URL and HTTP action. |

### Static assets (`static/src/`)

| Odoo 20 file | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `components/lead_generation_dropdown/crm_lead_gen_element.js` | whole file | none | **Out of scope**: webclient patch, ORM call and action service. |
| `js/tours/crm_iap_lead.js` | whole file | none | **Out of scope**: tour registry, markup and translations. |

### Tests (`tests/test_lead_mine.py`, `tests/common.py`)

The Odoo tests are ORM integration tests with mocked IAP calls. Their pure
expectations are ported: `test_mine_error_credit` and `test_mine_error_no_result`
to `classifyMiningResponse`, and `test_mine_wcompany` to
`leadValsFromResponse`. `test_mine_error_jsonrpc_exception` asserts a
`UserError` from the RPC wrapper, which is the caller's. The mock harness,
mocked gateway and `crm.lead.create` patch are not ported.

## Gaps

- **Storage**: no ORM models or tables for `crm.iap.lead.industry`,
  `crm.iap.lead.industry.division`, `crm.iap.lead.role`,
  `crm.iap.lead.seniority`, `crm.iap.lead.mining.request`, or the
  `crm.lead.lead_mining_request_id` column. Their field lists, `_order`
  clauses, required/relational attributes and SQL `unique (name)` constraints
  belong to the database schema layer.
- **Seed and reference data**: `data/crm.iap.lead.industry.csv`,
  `crm.iap.lead.industry.division.csv`, `crm.iap.lead.role.csv`,
  `crm.iap.lead.seniority.csv`, `data/ir_sequence_data.xml` and the mail
  template `data/mail_template_data.xml`.
- **Mail and IAP**: sending `crm_iap_mine.lead_generation_no_credits` and
  rendering `iap_mail.enrich_company`, the IAP account token, credits URL and
  the `iap_jsonrpc` call.
- **UI**: views, menus, settings, access rules, translations and the static
  assets listed above.

## Unknown

- Runtime parity with Odoo: no differential run. The addon's tests are
  integration tests, so ported expectations come from the source and Odoo's
  `tests/test_lead_mine.py`.
- Translation of the English msgids kept in the port.
- Exact `str.title()` behavior for multi-character titlecase mappings and
  `textwrap` hyphen splitting: `textwrapShorten`/`pythonTitle` document what is
  not reproduced.
- The order of `email_to` addresses: Odoo joins a Python set, so its order is
  arbitrary.

## Intentional differences

- Odoo `False` is `null`; absent or null company fields normalize to the Odoo
  field default (`''` for text, `null` for relations).
- `tag_ids` keeps the `(6, 0, ids)` command so the vals can be passed to a
  create directly.
- `buildNoCreditEmailValues` returns first-seen distinct emails instead of a
  set-ordered join.
- `enrichmentTemplateValues` returns a new object instead of mutating the
  response data.