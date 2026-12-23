# Argentina withholding localization behavior

`packages/addon-l10n-ar-withholding` ports the pure behavior of Odoo 20's
`l10n_ar_withholding` addon: the withholding tax computation of the earnings
and IIBB regimes, the earnings scale, partner regime helpers, the validation
constraints, the domain builders and the wizard payload decisions. The public
entry point is `packages/addon-l10n-ar-withholding/index.ts`; every module in
`lib/` is private.

The addon is built on `l10n_account_withholding_tax` (the generic withholding
wizard and line) and `l10n_latam_check` (Argentine checks). Those addons are not
ported in this package: the generic computation the AR code delegates to, the
ORM fields, computes and onchanges, the chart data loading, the views and the
reports are out of scope or gaps, per method below. No database or endpoint
behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `EARNINGS_TAX_TYPES` | `models/account_tax.py:4` | `EARNINGS_TAX_TYPES`, `isEarningsRegime` | **Ported, verified**: the tuple and both membership branches. |
| `l10n_ar_withholding_tax_type`, `l10n_ar_code`, `l10n_ar_non_taxable_amount`, `l10n_ar_minimum_threshold`, `l10n_ar_state_id`, `l10n_ar_scale_id` fields | `models/account_tax.py:7-31` | `WithholdingTaxType` union; the other values are inputs of the pure functions | **Out of scope**: field storage and views belong to the schema and the ledger. |
| `_check_l10n_ar_withholding_tax_type_alignment` | `models/account_tax.py:46-57` | `checkWithholdingTaxTypeAlignment` | **Ported, verified**: non-AR, regime without withholding, scale-less earnings scale, earnings purchase without ARCA code, sale and IIBB exemptions, first-error order. Returns Odoo's message instead of raising; the constraint trigger is not ported. |
| `create`/`write` | `models/account_tax.py:59-63` | `cleanRegimeVals` | **Ported (pure part), verified**: the value cleaning of both hooks. The ORM hooks themselves are out of scope. |
| `_l10n_ar_clean_regime_vals` | `models/account_tax.py:66-77` | `cleanRegimeVals` | **Ported, verified**: non-withholding reset, non-earnings reset, sale-side reset, purchase earnings kept, `vals.get` defaults, no mutation. |
| `_prepare_base_line_tax_repartition_grouping_key` | `models/account_tax.py:79-89` | `ar-keep-zero-withholding-lines` option of `@odoo/pkg-tax` | **Ported elsewhere**: the AR grouping-key option in `packages/pkg-tax/lib/tax-option-effects.ts` (see [Tax storage and behavior](tax.md)). |
| `_check_withholding_line_sequence_number` | `models/account_payment.py:9-18` | `checkWithholdingLineSequenceNumber` | **Ported, verified**: paid/reconciled AR payments, name or sequence, draft and non-AR. Returns Odoo's message instead of raising. |
| `_compute_withholding_hide_name` (payment) | `models/account_payment.py:20-24` | `computeWithholdingHideName` | **Ported, verified** for AR and non-AR; the generic `super()` value is a parameter. |
| `_l10n_ar_get_payment` (payment withholding line) | `models/account_payment_withholding_line.py:7-8` | none | **Out of scope**: an ORM relation accessor. |
| `_compute_amount` (AR branch) | `models/account_withholding_line.py:9-49` | `isArPurchaseWithholding`, `computeArWithholdingAmount` | **Ported, verified**: purchase filter, ARS conversion, earnings accumulation, non-taxable clamp, scale or rate, already-withheld subtraction, minimum threshold, conversion back. Partner lookup and `_read_group` are caller inputs. The sale-side generic branch is a **Gap**: it belongs to `l10n_account_withholding_tax`, which is not ported. |
| `_l10n_ar_apply_withholding_tax` | `models/account_withholding_line.py:51-68` | `applyWithholdingTax` | **Ported, verified** through `@odoo/pkg-tax` (`computeAll` with the withholding option and `calculateWithholdingTaxes`); the negated tax amount, currency rounding and the `round_globally` document rounding of a single line are covered. |
| `_l10n_ar_get_payment` (withholding line) | `models/account_withholding_line.py:70-72` | none | **Out of scope**: an ORM accessor meant to be overridden by the payment line. |
| `from_amount`, `fixed_amount` computes | `models/l10n_ar_earnings_scale_line.py:39-53` | `earningsScaleLineFromAmount`, `earningsScaleLineFixedAmount`, `computeEarningsScaleLine`, `computeEarningsScale` | **Ported, verified**: chaining from zero, fixed accumulation, equal tops, unordered input. |
| `_l10n_ar_get_tax_amount_from_bracket` | `models/l10n_ar_earnings_scale.py:11-26` | `earningsScaleTaxAmount` | **Ported, verified**: bracket selection, top-of-bracket boundary, above the last bracket, below the table, empty scale. |
| `_check_partner_tax_dates` | `models/l10n_ar_partner_tax.py:36-38` | `checkPartnerTaxDates` | **Ported, verified**: reversed, equal, ordered and open ranges. Returns Odoo's message instead of raising. |
| `_l10n_ar_get_withholding_taxes_from_regime` | `models/res_partner.py:22-39` | `partnerTaxRegimeDomain`, `companyParentOfDomain` | **Ported (domain), verified**: company parent-of domain, commercial partner, withholding-only, side, active, inclusive validity range. Executing the search is out of scope. |
| `_l10n_ar_get_period_accumulation` | `models/res_partner.py:41-84` | `periodAccumulationDomains`, `monthBounds`, `accumulatePeriodValues` | **Ported (domains and values), verified**: month bounds, payment exclusion, ARCA-code grouping with the tax-id fallback, root company, posted lines, tax/base `any` searches, negated withheld sum. The `_read_group` execution is out of scope. |
| Chart template CSV registrations | `models/account_chart_template.py:10-34` | none | **Out of scope**: data loading belongs to the ledger. |
| `_get_ar_base_withholding_res_company` | `models/account_chart_template.py:36-41` | `AR_WITHHOLDING_COMPANY_DEFAULTS` | **Ported (payload)**: the `withholding_tax_base_account_id -> base_tax_account` mapping; applying it is out of scope. |
| `_get_default_withhold` | `wizards/account_payment_register.py:10-15` | `defaultWithhold` | **Ported, verified**: positive net residual, non-positive, empty and non-AR sets. Null means Odoo delegates to `super()`. |
| `_compute_amount` | `wizards/account_payment_register.py:18-69` | `convergeAmountToCheckTotal`, `amountFromWithholdings` | **Ported (pure parts), verified**: the early exits (non-supplier, zero checks, matching net), the overshoot restart, the 200-round secant loop, the slope guards and the reset on failure; the withholding-only branch sums the line amounts. Assigning wizard fields and recomputing cached computes is out of scope. |
| `_onchange_withholding_line_ids` | `wizards/account_payment_register.py:71-77` | `amountFromWithholdings` | **Ported (pure part)**: the onchange wiring is out of scope. |
| `_l10n_ar_set_amount_from_withholdings` | `wizards/account_payment_register.py:79-83` | `amountFromWithholdings` | **Ported, verified**: the sum;`env.protecting` is out of scope. |
| `_l10n_ar_set_amount_and_recompute_withholdings` | `wizards/account_payment_register.py:85-100` | none | **Out of scope**: ORM cache invalidation and compute scheduling; the algorithm it feeds is `convergeAmountToCheckTotal`. |
| `_compute_actionable_errors` (AR part) | `wizards/account_payment_register.py:102-136` | `computeActionableErrors` | **Ported, verified**: grouping warning, sequence warning with the tax-name list, adjustment warning, key order and levels. The generic `super()` errors are the caller's. |
| `_compute_withholding_outstanding_account_id` | `wizards/account_payment_register.py:138-149` | `withholdingOutstandingAccountRef`, `computeWithholdingOutstandingAccount` | **Ported (decision), verified**: skip for paid-through-method or already set accounts, chart reference per payment type, transfer-account fallback. Resolving the chart reference is the caller's. |
| `_compute_withholding_line_ids` | `wizards/account_payment_register.py:151-183` | `diffRegimeWithholdingLines` | **Ported (diff), verified**: outdated lines, missing taxes, no-regime keep. Wizard field assignment and the generic `super()` lines are out of scope. |
| `_compute_withholding_hide_name` (wizard) | `wizards/account_payment_register.py:185-189` | `computeWithholdingHideName` | **Ported, verified**, same function as the payment one. |
| `_compute_comodel_percentage_paid_factor` | `wizards/account_payment_register_withholding_line.py:8-23` | `arPercentagePaidFactor` | **Ported, verified**: residual share, zero fallbacks, non-AR and non-withholding-only delegation. |
| `_compute_base_amount` | `wizards/account_payment_register_withholding_line.py:25-44` | `computeWithholdingBaseAmount` | **Ported, verified**: untaxed vs VAT-included base, per-move conversion, paid factor, non-AR and no-tax delegation. |
| `data/earnings_table_data.xml` | `data/earnings_table_data.xml` | `NORMAL_SCALE`, `SCALE_119`, `AR_EARNINGS_SCALES` | **Ported (payload), verified**: both bracket tables (8 lines each) as constants. Loading them into records is **out of scope** (the ledger). |
| Other data, views, security, translations, demo | `data/template/`, `views/`, `security/`, `i18n/`, `demo/` | none | **Out of scope**: the ledger owns data loading and the UI owns views. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-ar-withholding/tests/`:
the scale chaining and progressive amount; the Odoo payment vectors for
earnings at a rate (1,327.8 then 2,400), earnings scale (1,600 then 7,480), the
119 scale accumulation, the refund give-back (127.8), foreign-currency
withholdings (55.20 USD, 2.645 USD), IIBB rounding (7,023.92), the minimum
threshold; the three alignment errors; the regime cleaning cases of the Odoo
tests; partner validity dates; company parent-of, regime and accumulation
domains; month bounds; certificate-number validation; hide-name; default
withhold; actionable errors; the paid factor, the withholding base, the regime
line diff and the secant adjustment.

Unknown or not implemented:

- ORM constraint triggers, compute/store wiring, recordset iteration,
  translations and the `_()` interpolation (the English source string is
  returned).
- The generic withholding addon (`l10n_account_withholding_tax`): the
  sale-side amount computation, the generic wizard lines and outstanding
  accounts it computes before the AR overrides.
- `l10n_latam_check` (checks and their payment methods), the payment creation
  itself, and the chart data loading.
- Tax engine edge cases beyond what `@odoo/pkg-tax` covers (formula taxes,
  price-included withholding taxes); the withholding computation reuses its
  `computeAll`.

Evidence: `odoo-old/addons/l10n_ar_withholding` at commit 67611077d3ee
(`models/account_tax.py`, `models/account_payment.py`,
`models/account_withholding_line.py`, `models/l10n_ar_earnings_scale*.py`,
`models/l10n_ar_partner_tax.py`, `models/res_partner.py`,
`models/account_chart_template.py`, `wizards/account_payment_register*.py`,
`tests/test_withholding_ar_ri.py`) and the tests under
`packages/addon-l10n-ar-withholding/tests/`.
