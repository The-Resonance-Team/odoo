# Website CRM IAP Reveal

## Scope

Odoo 20 `website_crm_iap_reveal` ("Lead Generation From Website Visits")
creates CRM leads/opportunities from website visitor IPs by matching reveal
rules, calling the IAP reveal service, and posting enriched company/contact
data. Its Python side is four model files (`models/crm_lead.py`,
`models/crm_reveal_rule.py`, `models/crm_reveal_view.py`,
`models/ir_http.py`) plus a website-form controller
(`controllers/website_form.py`), XML data/views/security and i18n.

This slice adds the pure behavior in `packages/addon-website-crm-iap-reveal`:
one root entry point, `packages/addon-website-crm-iap-reveal/index.ts`, with
`lib/` private. Tests import only that root file. The addon tier order is
declared in `.dependency-cruiser.cjs`: `addon-website-crm-iap-reveal` sits in
tier 5, above `addon-iap-mail` (tier 3) and the manifest deps
`addon-website-crm` and `addon-crm-iap-mine` (crm_iap_mine is tier 4 in the
wave73 workspace; it is not present in this worktree). It declares no
workspace dependency because the ported decisions take plain values.

Manifest deps verified against
`odoo-old/addons/website_crm_iap_reveal/__manifest__.py` (pinned
`67611077d3ee`): `iap_crm`, `iap_mail`, `crm_iap_mine`, `website_crm`.
`iap_crm` has no separate package in this repo (only `addon-iap` exists);
`addon-crm-iap-mine` is not present in this worktree. No code import is made
from those addons; the tier placement and ledger record the dependency.

Out of scope for this addon: ORM models/searches/writes, SQL queries, cron
scheduling, IAP HTTP calls, GeoIP/request handling, mail/chatter posting,
views, data XML, security rules, static assets and i18n.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_crm_iap_reveal/` unless stated otherwise).
Line numbers are that checkout's.

"Ported" means the pure body is in `addon-website-crm-iap-reveal` and
unit-tested; it does not mean the ORM wiring, network calls, DB writes,
translations or request integration around it are ported.

## Method mapping

### `crm.lead` (`models/crm_lead.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `reveal_ip`, `reveal_iap_credits`, `reveal_rule_id` | `10-12` | none | **Storage only**: fields are modelled in Odoo; no storage/schema port in this slice. |
| `_merge_get_fields` | `14-15` | `mergeGetFields` / `REVEAL_MERGE_FIELDS` in `lib/lead.ts` | **Ported**: reveal fields are appended to the parent merge whitelist. Evidence: `tests/lead.test.ts`, 1 test. |

### `crm.reveal.rule` (`models/crm_reveal_rule.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| defaults/constants (`DEFAULT_ENDPOINT`, batch/month limits) | `22-24` | `DEFAULT_ENDPOINT`, `DEFAULT_REVEAL_BATCH_LIMIT`, `DEFAULT_REVEAL_MONTH_VALID`, `REVEAL_ENDPOINT_PATH` in `lib/rule.ts` | **Ported**. Evidence: `tests/rule.test.ts`, 1 test. |
| `_compute_lead_count` | `74-81` | none | **Out of scope**: read_group/ORM compute. |
| `_check_regex_url` | `83-90` | `isRevealRegexValid` in `lib/rule.ts` | **Ported** for the validity decision (empty accepted, invalid regex rejected). The ValidationError raise is the caller's concern. Evidence: `tests/rule.test.ts`, 1 test. |
| `action_get_lead_tree_view` / `action_get_opportunity_tree_view` | `92-102` | none | **Out of scope**: UI actions. |
| `_get_active_rules` | `104-170` | `buildActiveRevealRules`, `normalizeRevealRegex` in `lib/rule.ts` | **Ported**: regex normalization (`'' -> '.*'`, `'/' -> '.*/$'`), country/state rule indexing, and state wildcard removal when a concrete state is selected. The ORM search/cache decorator is not ported. Evidence: `tests/rule.test.ts`, 2 tests. |
| `_add_to_country` | `172-178` | internal to `buildActiveRevealRules` | **Ported** as part of rule-index building. Evidence: covered by `tests/rule.test.ts`. |
| `_match_url` | `180-196` | `matchRevealRules` in `lib/rule.ts` | **Ported**: country/state/website/exclusion/regex matching. Regex matching uses JS `RegExp.test` (see Intentional differences). Evidence: `tests/rule.test.ts`, 3 tests. |
| `_process_lead_generation` | `198-223` | none | **Out of scope**: cron orchestration, DB commit, IAP call sequencing. |
| `_unlink_unrelevant_reveal_view` | `225-238` | `computeRevealLeadMonthCutoff` in `lib/rule.ts` | **Ported** for the month-valid default/cutoff date decision. The ORM search/unlink is out of scope. Evidence: `tests/rule.test.ts`, 1 test. |
| `_get_reveal_views_to_process` | `240-253` | `DEFAULT_REVEAL_BATCH_LIMIT` | **Partially ported**: batch limit constant only. SQL grouping/query is **out of scope**. |
| `_prepare_iap_payload` | `255-272` | `prepareIapPayload` in `lib/rule.ts` | **Ported**: dedupe rule ids across IPs, preserve first-seen order, build payload shape. Evidence: `tests/rule.test.ts`, 1 test. |
| `_get_rules_payload` | `274-307` | `buildRevealRulePayload` in `lib/rule.ts` | **Ported**: company/people payload fields, `extra_contacts - 1`, role/seniority reveal ids, company country code. Evidence: `tests/rule.test.ts`, 1 test. |
| `_perform_reveal_service` | `309-350` | `classifyRevealServiceResult` in `lib/rule.ts` | **Partially ported**: result classification for done/not-found/missing IPs and credit-error flag. IAP RPC, ORM writes, notifications and config-parameter reset are **out of scope**. Evidence: `tests/rule.test.ts`, 1 test. |
| `_iap_contact_reveal` | `352-354` | `DEFAULT_ENDPOINT`, `REVEAL_ENDPOINT_PATH`, `REVEAL_IP_PARAM` in `lib/rule.ts` | **Out of scope** for network call; endpoint constants are ported. |
| `_create_lead_from_response` | `356-386` | `decideRevealLeadCreate` in `lib/rule.ts` | **Partially ported**: skip/create guard decisions (no rule, no clearbit, existing clearbit). Lead creation, chatter post and template rendering are **out of scope**. Evidence: `tests/rule.test.ts`, 1 test. |
| `_lead_vals_from_response` | `388-420` | `buildRevealLeadVals` in `lib/rule.ts` | **Ported**: composes caller-supplied `lead_vals_from_response` base values with first person contact fields, reveal fields, referred value and suffix. The `crm.iap.lead.helpers` lookup is caller input (see Intentional differences). Evidence: `tests/rule.test.ts`, 2 tests. |

### `crm.reveal.view` (`models/crm_reveal_view.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `DEFAULT_REVEAL_VIEW_WEEKS_VALID` / fields / SQL constraints | `10-24` | `DEFAULT_REVEAL_VIEW_WEEKS_VALID`, `RevealViewRecord`/`RevealViewState` in `lib/view.ts` | **Partially ported**: constant and value shapes. SQL unique/index constraints are **out of scope** (storage). |
| `_clean_reveal_views` | `26-33` | `computeRevealViewCleanupCutoff` in `lib/view.ts` | **Ported** for cutoff-date decision. ORM search/unlink is out of scope. Evidence: `tests/view.test.ts`, 1 test. |
| `_create_reveal_view` | `35-51` | `planRevealViewCreate` in `lib/view.ts` | **Ported** for the create/skip plan and cookie exclusion update. SQL insert, ON CONFLICT and ORM cache are **out of scope**. Evidence: `tests/view.test.ts`, 2 tests. |

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_serve_page` | `17-50` | `planRevealViewCreate` (consumed by caller) | **Out of scope**: request/response/GeoIP/cookie/visitor handling and logging. The pure reveal-view creation decision it calls is ported in `lib/view.ts`; request gating is **unknown/unported** (no pure entry point added). |

### Controller (`controllers/website_form.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_handle_website_form` | `13-21` | `computeRevealIpFormPatch` in `lib/controller.ts` | **Ported** for the crm.lead reveal_ip injection decision. The request mutation and super call are out of scope. Evidence: `tests/controller.test.ts`, 3 tests. |

### Data, views, security, static and i18n

**Out of scope**: `data/` (cron, model data, mail templates), `views/`,
`security/ir.model.access.csv`, static assets and i18n are
XML/data/translations. `__manifest__.py` is the source of dependency/tier
verification.

## Verified versus unknown

**Verified** by `packages/addon-website-crm-iap-reveal/tests/` (20 tests across
four files): merge-field extension; reveal regex normalization/validation;
active-rule cache shape and state-wildcard handling; URL matching by
country/state/website/exclusion/regex; IAP rule payload and batched payload
dedupe/order; reveal lead-create guards; reveal lead value composition
(base vals + first person + reveal fields + suffix); reveal service result
classification and month cutoff; reveal-view cleanup cutoff and view-create
cookie plan; controller reveal_ip injection for crm.lead forms.

**Unknown / unported**: ORM compute/store/search/write behavior; SQL query
shape and transaction/commit semantics; IAP endpoint contract beyond the
constant path; GeoIP request gating in `ir.http._serve_page` (public user,
visitor lead exclusion, missing IP/country handling, cookie lifetime) — marked
unknown because no request/runtime harness exists in this package; mail
template rendering and chatter posting; cron registration/runtime; security
rules; and all out-of-scope items above.

## Intentional differences

- Odoo's `False` is represented as `false`/`null` in plain data; ids are
  `bigint` and missing many2one values are `null`/`false` depending on the
  field's Odoo sentinel.
- `buildActiveRevealRules` takes plain rule records instead of ORM records and
  does not apply `@ormcache`; cache invalidation is an ORM concern.
- `matchRevealRules` uses JavaScript `RegExp.test` for URL matching. Python
  `re.search` and JS regex engines differ on some syntax; common URL regexes
  used by this addon are expected to match equivalently, but full Python-regex
  parity is **unknown**.
- `buildRevealLeadVals` accepts the base lead values as input rather than
  calling `crm.iap.lead.helpers.lead_vals_from_response` from `addon-crm-iap-mine`.
  This keeps the pure module decoupled (the dependency package is not present
  in this worktree) while preserving the Odoo composition order.
- `planRevealViewCreate` returns a new exclusion list instead of mutating the
  request cookie list in place.
- Date cutoffs use UTC date arithmetic on YYYY-MM-DD inputs; Odoo uses
  `datetime.date.today()`/`relativedelta` in server-local context. The
  month/week offset arithmetic is the same for calendar dates; timezone of
  "today" is caller-owned and therefore **unknown** at this layer.
