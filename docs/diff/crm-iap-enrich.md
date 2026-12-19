# CRM IAP lead enrichment

## Scope

Odoo 20 `crm_iap_enrich` enriches CRM leads from their email domain through
the IAP reveal service. The manifest depends on `iap_crm` and `iap_mail`; the
Python side is two files: `models/crm_lead.py` (213 lines) and
`models/res_config_settings.py` (21 lines). The rest of the addon is data,
views, mail templates and translations.

The rewrite's storage already exists: `CrmLeadCrmIapEnrich` in
`packages/pkg-db/prisma/models/crm_iap_enrich/sidecars.prisma` carries
`iap_enrich_done`, and `CrmLeadIapCrm` in
`packages/pkg-db/prisma/models/iap_crm/sidecars.prisma` carries `reveal_id`
(the `iap_crm` addon's field). Storage is not behavior. This slice adds the
pure behavior in `packages/addon-crm-iap-enrich`: one root entry point,
`packages/addon-crm-iap-enrich/index.ts`, with `lib/` private. Tests import
only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-crm-iap-enrich` sits in tier 4, above `addon-crm` and `addon-iap-mail`
(tier 3) and `addon-iap` (tier 1), matching the manifest dependencies. The
package imports no addon today because its functions take plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/crm_iap_enrich/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-crm-iap-enrich` and unit-tested; it
does not mean the ORM wiring, searches, writes, chatter, IAP request or cron
around it is ported.

## Method mapping

### `crm.lead` (`models/crm_lead.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_inherit = 'crm.lead'` | `13-14` | none | **Out of scope**: model inheritance. |
| `iap_enrich_done` Boolean | `16` | none | **Storage only** (`CrmLeadCrmIapEnrich.iapEnrichDone`); the flag is read by the ported decisions. |
| `show_enrich_button` compute | `17`, `19-25` | `computeShowEnrichButton` in `lib/enrich-button.ts` | **Ported**: hidden for an inactive lead, no email, `email_state == 'incorrect'`, already enriched, a reveal id or probability exactly 100; shown otherwise. The `@api.depends` list omits `active` and `email_state`; that is an Odoo inconsistency, not a ported behavior. Evidence: `tests/enrich-button.test.ts`, 7 tests. |
| `_iap_enrich_leads_cron(enrich_hours_delay=24, batch_size=50)` | `27-39` | `computeEnrichCutoff`, `buildEnrichLeadsDomain`, `ENRICH_HOURS_DELAY`, `ENRICH_BATCH_SIZE` in `lib/enrich-cron.ts` | **Partially ported**: the cutoff (`now - timedelta(hours=...)`) and the exact search domain (prefix order kept; `False` is JS `false`; the cutoff is a `Date`). Gap: `search` and `leads.iap_enrich(batch_size=...)` are the caller's; `env.cr.now()` is supplied. Evidence: `tests/enrich-cron.test.ts`, 5 tests. |
| `create` | `41-49` | `computeEnrichMode`, `shouldTriggerEnrichCron` in `lib/enrich-settings.ts` | **Partially ported**: the `setting or 'auto'` fallback and the trigger decision (auto mode and an existing cron). Gap: the config parameter read, `env.ref`, `cron._trigger()` and the create itself. No Odoo unit test for the trigger; derived from the source. Evidence: `tests/enrich-settings.test.ts`, 7 tests. |
| `_process_leads(send_notification=True)` | `51-104` | `classifyLeadEnrichment`, `planLeadEnrichment` in `lib/enrich-process.ts`; `planEnrichFailure`, `planEnrichSuccess`, `shouldSendEnrichNotification` in `lib/enrich-failure.ts` | **Partially ported**: the per-lead decision (skip won/done, skip no email, mark done with the no-email template when normalization fails, mark done with the notfound template for a generic provider, otherwise collect `{lead id: domain}`), the dict semantics of `lead_emails`, the empty-request exit, and the notification/error decisions (no-credit then re-raise, error then swallow, success). Gaps: `tools.email_normalize` is not ported (caller supplies the normalized value; raw is used when omitted), `iap.enrich.api._request_enrich` is the IAP network call, the writes and `message_post_with_source` are DML/chatter, and the payload builders live in `addon-iap-mail`. Evidence: `tests/enrich-process.test.ts` (13 tests) and `tests/enrich-failure.test.ts` (7 tests), mirroring `tests/test_lead_enrich.py`. |
| `iap_enrich(*, batch_size=50)` | `106-156` | `shouldSendEnrichNotification` only | **Out of scope**: record locking (`try_lock_for_update`), cron progress commits/rollbacks, savepoints, batch commits and the locked-batch reschedule (`ENRICH_LOCK_RESCHEDULE_MINUTES` is exported for the caller). The `send_notification = not from_cron` decision is ported. |
| `_iap_enrich_from_response(iap_response)` | `158-207` | `computeEnrichLeadPlan`, `planEnrichResponses`, `buildEnrichTemplateValues` in `lib/enrich-response.ts` | **Partially ported**: the fill-only field mapping (`partner_name`/`reveal_id`/`street`/`city`/`zip` zipped with `name`/`clearbit_id`/`location`/`city`/`postal_code`), the first phone number, the upper-cased country code to resolve and the unmodified state code with its country scope, the not-found branch for missing/false/empty payloads, and the template values with `flavor_text`. Gaps: the `search` over response ids, `res.country`/`res.country.state` searches, `write`, `message_post_with_source` and the returned recordset. Evidence: `tests/enrich-response.test.ts`, 13 tests, using the simulator payload from `addons/iap/tests/common.py` and `test_enrich_internals`. |
| `_merge_get_fields_specific` | `209-213` | `computeMergeIapEnrichDone` in `lib/enrich-merge.ts` | **Ported** for the contributed entry: `iap_enrich_done` is true when any merged lead has it (empty `any` is false). Gap: the merge framework and the other specific fields are in `addon-crm`/the caller. Evidence: `tests/enrich-merge.test.ts`, 3 tests, mirroring `tests/test_crm_lead_merge.py`. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_values` | `10-15` | `computeLeadEnrichAuto` in `lib/enrich-settings.ts` | **Partially ported**: `lead_enrich_auto` is `'auto'` when the cron exists and is active, else `'manual'`. Gap: `super().get_values()` and the cron reference are the caller's. Evidence: `tests/enrich-settings.test.ts`. |
| `set_values` | `17-21` | `computeCronActiveUpdate` in `lib/enrich-settings.ts` | **Partially ported**: the new cron active value, or null when there is no cron or it already matches (`lead_enrich_auto == 'auto'`). Gap: `super().set_values()`, the cron reference and the write. Mirrors `test_lead_enrich_auto_setting`. |

### `iap` constant used by the addon (`addons/iap/tools/iap_tools.py`)

| Odoo 20 constant | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_MAIL_PROVIDERS` | `21-48` | `MAIL_PROVIDERS`, `isGenericMailProvider` in `lib/mail-providers.ts` | **Ported**: the set is transcribed verbatim (231 entries, including the trailing-space and non-domain entries) because `crm_lead.py:72` tests exact membership. `_MAIL_DOMAIN_BLACKLIST` (`:49`) is not used by this addon. Evidence: `tests/mail-providers.test.ts`, 5 tests. |

## Data and views

- `data/ir_cron.xml`: the `ir_cron_lead_enrichment` record. **Out of scope**
  as a record; its interval defaults are exported as
  `ENRICH_CRON_INTERVAL_NUMBER`/`ENRICH_CRON_INTERVAL_TYPE`.
- `data/ir_action.xml`: the "Enrich" server action. **Out of scope** (ORM
  action).
- `data/mail_templates.xml`: the chatter templates posted by the methods.
  **Out of scope** (mail rendering); the template choice is ported as
  `LeadEnrichTemplate`.
- `views/crm_lead_views.xml` and `views/res_config_settings_view.xml`:
  **Out of scope** (UI).
- `i18n/`: **Out of scope**. The English source strings are kept as constants.

## Out of scope

- IAP network calls (`iap.enrich.api._request_enrich`, `_contact_iap`), the
  HTTP endpoint and account token.
- ORM searches, writes, record locking, batch commits/savepoints, cron
  progress and rescheduling.
- Chatter and mail template rendering; the notification payload builders
  (already in `addon-iap-mail`).
- The `iap_crm` `reveal_id` field and the `crm` merge framework themselves.
- Views, data records, assets and translations.

## Unknown

- No runtime differential against Odoo was run: expected values come from the
  pinned source and its tests.
- `tools.email_normalize` is not ported. Without a caller-supplied normalized
  value the raw email is used, so an email that Odoo would fail to normalize
  can be enriched here. Domain extraction is the source's `split('@')[1]`.
- The enrich service response has no schema in Odoo; `EnrichCompanyData` is an
  open record typed for the fields the method reads.
- The `res.country`/`res.country.state` search results are caller lookups. If a
  code matches nothing, Odoo writes an empty id (`False`); the port leaves that
  outcome to the caller.
- Translations are not ported; the English source text is used.
- Odoo's `iap_enrich` concurrency behavior (which batch a locked lead lands in,
  how many batches a run commits) is not modelled.

## Intentional differences

- Odoo `False` is modelled as `null` (missing Char/selection/relation) or JS
  `false` (boolean and domain leaf values).
- `buildEnrichTemplateValues` returns a copy; Odoo mutates the response dict
  in place before rendering.
- The cron cutoff is a `Date` and the domain values are JS `false`/`true` and
  that `Date`; an Odoo domain would carry a datetime and Python `False`.