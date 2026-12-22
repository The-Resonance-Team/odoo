# France PDP late payment penalty rate behavior

`packages/addon-l10n-fr-pdp-penalty-rate` ports the pure part of Odoo 20's
`l10n_fr_pdp_penalty_rate` addon (`odoo-old/addons/l10n_fr_pdp_penalty_rate`).
The public entry point is `packages/addon-l10n-fr-pdp-penalty-rate/index.ts`;
implementation stays private under `lib/`. The package depends on no other
addon package, so it declares no tier in `.dependency-cruiser.cjs`; the root
`packages/*` workspace glob registers it.

The port covers the semester date decision, the applicability decisions, the
posting-time rate grouping/snapshot plan, the IAP rate response parsing and
cache merge, and the note/warning text formatting. The ORM fields, the `_post`
hook, database search/create/constraints, message logging, `sudo` access
rights, settings and report views, security rules and translations are not
ported.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior by this package's tests.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `l10n_fr_pdp_late_payment_penalties_rate` field | `l10n_fr_pdp_penalty_rate/models/account_move.py:8-15` | `DEFAULT_LATE_PAYMENT_PENALTIES_RATE`, `roundRate` | **Ported** default and the `digits=(16, 2)` rounding; field storage and `copy=False`/`readonly` are out of scope |
| `_l10n_fr_pdp_is_late_payment_penalties_applicable` | `account_move.py:17-23` | `isLatePaymentPenaltiesApplicable` | **Ported, verified** for posted sale invoices, credit notes, draft moves, receipts, vendor bills and an out-of-scope company. The partner country is not an input, matching the B2BI test |
| `_l10n_fr_pdp_set_late_payment_penalties_rate` | `account_move.py:25-58` | `planLatePaymentPenalties` | **Ported, verified** for grouping by company and semester, one resolution per company, per-company rates, the manual fallback and its warning. The recordset writes and `_message_log` are out of scope |
| `_post` | `account_move.py:60-63` | not ported | **Out of scope**: ORM hook; the caller invokes the plan after posting |
| `_l10n_fr_pdp_get_late_payment_penalty_note` | `account_move.py:65-73` | `latePaymentPenaltyNote` | **Ported, verified** for `12.40%` and `10%`. `_()` translation is not ported |
| `_l10n_fr_pdp_get_default_notes` | `account_move.py:75-79` | `withLatePaymentPenaltyNote` | **Ported, verified** including the empty-notes falsy check |
| `account.edi.common._get_default_notes` | `l10n_fr_pdp_penalty_rate/models/account_edi_common.py:7-11` | `withLatePaymentPenaltyNote` | **Ported** through the same helper; `vals['invoice']` record access is out of scope |
| `l10n_fr_pdp.late.payment.penalty.rate._get_rates` | `late_payment_penalty_rate.py:25-44` | `resolveRates`, `missingPeriods` | **Ported, verified** for a complete cache (no fetch), a missing period (one sorted fetch and merge) and an empty fetch (no merge). The DB search/create and `sudo` are out of scope |
| `_fetch_rates` | `late_payment_penalty_rate.py:46-68` | `fetchRates`, `latePaymentPenaltyRatesUrl`, `buildRatesRequestParams` | **Ported, verified** for the endpoint URL, the `period_starts` parameters, transport failure and an invalid response. The proxy-user server URL and IAP transport are injected |
| `_parse_rates_response` | `late_payment_penalty_rate.py:70-77` | `parseRatesResponse` | **Ported, verified** for valid responses, duplicate periods, a missing period, an extra period, an invalid period and an invalid rate |
| `_period_start_unique` constraint | `late_payment_penalty_rate.py:20-23` | not ported | **Out of scope**: database constraint |
| `l10n_fr_pdp_manual_late_payment_penalties_rate` and automatic/applicable fields | `res_company.py:9-20` | `CompanyPenaltyRatesInput`, `latePaymentPenaltiesApplicableForCountry` | **Ported** decision inputs; field storage is out of scope |
| `_compute_l10n_fr_pdp_late_payment_penalties_applicable` | `res_company.py:22-28` | `latePaymentPenaltiesApplicableForCountry`, `getTerritoryType`, `E_INVOICING_ZONES` | **Ported, verified** for FR/GP (in scope) and GF (out of scope). The territory table is mirrored from the sibling `l10n_fr_pdp` module because `addon-l10n-fr-pdp` is not on this branch |
| `_l10n_fr_pdp_get_semester_start` | `res_company.py:30-36` | `semesterStart` | **Ported, verified** against the four Odoo boundary cases, plus a falsy reference date and `Date` input |
| `_l10n_fr_pdp_get_late_payment_penalties_rates` | `res_company.py:38-43` | `companyLatePaymentPenaltiesRates` | **Ported, verified** for automatic off, `demo` EDI mode and automatic on. The cache lookup is injected |
| `res.config.settings` related fields | `res_config_settings.py:5-19` | not ported | **Out of scope**: settings storage |
| `formatLang(..., digits=0 if rate.is_integer() else 2)` | `account_move.py:47,68`; `odoo/tools/misc.py:1311-1381` | `formatPenaltyRate`, `formatLangNumber`, `floatRound` | **Ported**, verified for `10`, `12.40`, `12.15`, grouping and custom separators. The `res.lang` lookup and translations are not modelled |
| Float field rounding | `odoo/orm/fields_numeric.py:169-174`; `odoo/tools/float_utils.py:72-152` | `floatRound`, `roundRate` | **Ported**, `HALF-UP` verified for IEEE-754 tie cases; `HALF-EVEN` verified; `HALF-DOWN`, `UP` and `DOWN` are implemented but only spot-checked |
| Views, report template, security and i18n | `views/`, `security/`, `i18n/` | not ported | **Out of scope**: UI and data loading |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-fr-pdp-penalty-rate/tests/`:
the semester boundaries from `test_semester_start_boundaries`; the note
containing `12.40%` from `test_manual_rate_is_snapshotted_when_invoice_is_posted`;
the response mismatch from `test_invalid_iap_response_is_ignored`; one rate
resolution per company and semester from
`test_iap_rate_is_requested_once_for_current_semester`; the cross-company batch
from `test_iap_rates_are_requested_in_batch`; the manual fallback and warning
from `test_iap_failure_keeps_rate_and_retries_on_next_invoice`; the backdated
semester from `test_automatic_rate_is_fetched_for_backdated_invoice`; the
manual backdated rate; the multicompany rate; the out-of-scope company; the
vendor bill and receipt skip; and the customer credit note.

Unknown or not implemented:

- Translations: every `_()` string is returned in English.
- Locale formatting: `formatLangNumber` defaults to en_US separators and does
  not read `res.lang` grouping rules.
- ORM storage, the unique constraint, `sudo` access, `_post`, message logging,
  settings writes, views, security and the invoice report.
- The IAP transport and the PDP server URL resolution from
  `account_edi_proxy_client.user`.
- Exception classes: `fetchRates` swallows every thrown error, whereas Odoo
  catches only `RequestException`, `KeyError`, `TypeError` and `ValueError`.
- Timezone handling of `fields.Date.today()`: dates are UTC calendar dates.

Evidence: `odoo-old/addons/l10n_fr_pdp_penalty_rate/models/`,
`odoo-old/addons/l10n_fr_pdp_penalty_rate/tests/test_late_payment_penalties.py`,
`odoo-old/addons/l10n_fr_pdp/utils/drom_com_territories.py`,
`odoo-old/odoo/tools/float_utils.py`, `odoo-old/odoo/tools/misc.py` and the
tests under `packages/addon-l10n-fr-pdp-penalty-rate/tests/`.