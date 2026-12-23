# Withholding tax localization behavior

`packages/addon-l10n-account-withholding-tax` ports the pure behavior of Odoo
20's `l10n_account_withholding_tax` addon: the withholding tax configuration,
the withholding line sequencing and amounts, the withholding tax domain, the
withholding line diff and journal-item payload, and the payment / register
payment / move / product computations. The public entry point is
`packages/addon-l10n-account-withholding-tax/index.ts`; every module in `lib/`
is private.

The addon extends `account`; its tax computation is `@odoo/pkg-tax`'s and its
tax-line aggregation is `addon-account`'s `computeMoveLineTaxLines`. Those
packages are reused, never reimplemented here. ORM fields, computes and
onchanges, constraint triggers, data loading, views and reports are out of
scope, per method below. No database or endpoint behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo method's output; "Unknown" means no evidence.

### `account.tax`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `is_withholding_tax`, `withholding_sequence_id` fields | `models/account_tax.py:13-23` | none | **Out of scope**: field storage and views belong to the schema and the ledger. |
| `_onchange_is_withholding_tax` | `models/account_tax.py:29-37` | `onchangeIsWithholdingTax` | **Ported, verified**: turning on forces `on_invoice`, `tax_excluded` and `-abs(amount)`; turning off only restores `abs(amount)`. |
| `_onchange_amount` | `models/account_tax.py:39-43` | `onchangeAmount` | **Ported, verified**: positive amounts reset the flag, zero and negative do not. |
| `_check_amount_type` | `models/account_tax.py:45-50` | `checkWithholdingTaxAmountType` | **Ported, verified**: group and division withholding taxes return Odoo's UserError message; percent and fixed pass. The constraint trigger is not ported. |
| `_compute_tax_label` | `models/account_tax.py:56-67` | `computeTaxLabel` | **Ported, verified**: a withholding tax uses `invoice_label` verbatim (even null), the others keep the base label. |
| `_add_tax_details_in_base_line` | `models/account_tax.py:73-82` | `withholding-taxes-excluded-from-totals` option of `@odoo/pkg-tax` | **Ported elsewhere**: the line filter in `packages/pkg-tax/lib/tax-option-effects.ts` (see [Tax storage and behavior](tax.md)). |

### `account.withholding.line`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Fields | `models/account_withholding_line.py:21-122` | none | **Out of scope**: storage, related fields and the analytic mixin. |
| `_compute_placeholder_type` | `models/account_withholding_line.py:128-143` | `computePlaceholderType` | **Ported, verified**: sequence, name, neither, and the previous type kept. |
| `_compute_original_amounts` | `models/account_withholding_line.py:145-210` | `computeOriginalAmounts` | **Ported, verified**: the four branches (no source currency with tax computation, same currency, foreign source to company currency, company to line currency), rounding at the line currency. The record field reads and the conversion-rate lookup are caller inputs. |
| `_compute_base_amount` | `models/account_withholding_line.py:212-223` | `computeBaseAmount` | **Ported, verified**: paid factor with a source currency, untouched base without one. |
| `_compute_amount` | `models/account_withholding_line.py:225-236` | `computeAmount` | **Ported, verified**: proportional tax on a manual base edit, zero original base. The generic branch is what the AR addon overrides. |
| `_compute_account_id` | `models/account_withholding_line.py:238-245` | `computeDefaultAccountId` | **Ported, verified**: the line account wins over the company withholding base account. |
| `_compute_type_tax_use`, `_compute_company_id`, `_compute_currency_id`, `_compute_comodel_date`, `_compute_comodel_payment_type`, `_compute_comodel_currency_id` | `models/account_withholding_line.py:249-268` | `computeWithholdingTypeTaxUse` for the tax-use one | **Out of scope** for the abstract raises and the related/compute wiring; the type-tax-use branch is **Ported, verified** (tax side, else payment type). |
| `_compute_comodel_percentage_paid_factor` (abstract default) | `models/account_withholding_line.py:258-259` | none | **Out of scope**: a constant `1.0` assignment. |
| `_update_placeholders` | `models/account_withholding_line.py:270-287` | `updatePlaceholders` | **Ported, verified**: id order, grouping by sequence, sequential numbering from `number_next_actual`, clearing for named/undefined lines, Odoo's write order. The writes are returned, not applied. |
| `_constrains_base_amount` | `models/account_withholding_line.py:293-298` | `checkBaseAmount` | **Ported, verified**: `compare_amounts` at the currency rounding, zero and negative refused, message returned instead of raised. |
| `_constrains_account_id` | `models/account_withholding_line.py:300-305` | `checkWithholdingAccount` | **Ported, verified**: a liquidity account or the transfer account is refused with the account display name; the caller supplies the liquidity accounts. |
| `_prepare_base_line_for_taxes_computation` | `models/account_withholding_line.py:311-346` | `prepareWithholdingBaseLine` | **Ported (values), verified**: pkg-tax base line, sign by payment type, conversion rate, computation key and manual amounts. The manual amounts are **not consumed** by pkg-tax (a gap). |
| `_prepare_withholding_amls_create_values` | `models/account_withholding_line.py:348-427` | `prepareWithholdingAmlValues` | **Ported (payload), verified**: tax line names and negation, partner, base aggregation by grouping key and names, counterpart values. The sequence numbering and the tax/accounting computation before the payload are the caller's (pkg-tax and `computeMoveLineTaxLines`); manual amounts are a gap. |
| `_get_withholding_tax_domain` | `models/account_withholding_line.py:429-434` | `getWithholdingTaxDomain`, `companyParentOfDomain` | **Ported (domain), verified**: company parent-of domain, side, withholding flag, prefix notation. Executing the search is out of scope. |
| `_need_update_withholding_lines_placeholder` | `models/account_withholding_line.py:436-438` | `needUpdatePlaceholders` | **Ported, verified**. |
| `_get_grouping_key` | `models/account_withholding_line.py:440-451` | `withholdingGroupingKey` | **Ported, verified**: value equality of the key, analytic distribution order included. |
| `_prepare_withholding_lines_commands` | `models/account_withholding_line.py:453-537` | `prepareWithholdingLinesCommands` | **Ported, verified**: create, update, duplicate pruning, deletion of vanished keys, manual names, tax groups, aggregation of equal keys. The ORM commands are returned as values. The base lines and tax names are caller inputs. |
| `_get_valid_liquidity_accounts` (abstract default) | `models/account_withholding_line.py:539-541` | `collectLiquidityAccountIds` in the child models | **Out of scope** for the abstract default; the concrete union is **Ported** as an id collection. |
| `_get_comodel_partner` | `models/account_withholding_line.py:543-545` | none | **Out of scope**: an ORM accessor; the partner id is an input of the payload. |
| `_is_refund` | `models/account_withholding_line.py:547-555` | `isRefund` | **Ported, verified**: both refund branches and the sale/purchase inbound/outbound matrix. |

### `account.payment` and `account.payment.withholding.line`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Payment fields | `models/account_payment.py:12-42` | none | **Out of scope**: storage, related fields and the selection. |
| `_compute_display_withholding` | `models/account_payment.py:48-65` | `computeDisplayWithholding` | **Ported (decision), verified**: matching taxes show it, none hides it. The company grouping and the tax search are caller inputs. |
| `_compute_withholding_hide_tax_base_account` | `models/account_payment.py:67-74` | `computeHideTaxBaseAccount` | **Ported, verified**. |
| `_compute_outstanding_account_id` | `models/account_payment.py:76-79` | none | **Out of scope**: only an added dependency, no logic. |
| `_compute_withholding_amount` | `models/account_payment.py:81-84` | `computeWithholdingAmount` | **Ported, verified**. |
| `_compute_withholding_net_amount` | `models/account_payment.py:86-89` | `computeWithholdingNetAmount` | **Ported, verified**. |
| `_compute_withholding_hide_name` | `models/account_payment.py:91-94` | `computeWithholdingHideName` | **Ported, verified**: also the wizard's identical method (`wizards/account_payment_register.py:242-245`). |
| `_onchange_withholding_line_ids` | `models/account_payment.py:100-113` | `onchangeWithholdingLineIds` | **Ported, verified**: the early exit and the placeholder refresh. The wizard's extra edit-right guard (`wizards/account_payment_register.py:261-275`) is a caller condition. |
| `_get_trigger_fields_to_synchronize` | `models/account_payment.py:119-122` | `getTriggerFieldsToSynchronize` | **Ported, verified**: the base fields then the two withholding ones. |
| `_prepare_move_withholding_lines` | `models/account_payment.py:124-129` | `shouldPrepareMoveWithholdingLines` | **Ported (decision)**: appending the payload is the caller's; the payload itself is `prepareWithholdingAmlValues`. |
| `_generate_journal_entry` | `models/account_payment.py:131-145` | `partitionWithholdPayments` | **Ported (split)**: withholding-only payments are separated from regular ones. Creating moves, writing state and zip pairing are out of scope. |
| `_prepare_move_liquidity_lines` | `models/account_payment.py:147-155` | `shouldSkipLiquidityLines` | **Ported (decision)**: a withholding-only payment with lines has no liquidity line. |
| `_check_payment_method_line_id` | `models/account_payment.py:157-159` | `checkPaymentMethodLineApplies` | **Ported (filter)**, verified: the base check is skipped for withholding-only payments. |
| `payment_id`, the comodel computes | `models/account_payment_withholding_line.py:18-26, 29-60` | `computeWithholdingTypeTaxUse`; the rest none | **Out of scope**: relations, dependencies and trivial propagation. |
| `_compute_comodel_percentage_paid_factor` | `models/account_payment_withholding_line.py:62-82` | `computePaymentPaidFactor` | **Ported, verified**: factor 1 without withholding-only, amount over converted total, zero fallback. The conversion is caller-supplied. |
| `_prepare_withholding_amls_create_values` | `models/account_payment_withholding_line.py:88-94` | `checkSinglePayment` + `prepareWithholdingAmlValues` | **Ported (payload check)**: the one-payment assertion returns its message (an empty set fails like the Odoo assert); the payload is shared with the base model. |
| `_get_valid_liquidity_accounts` | `models/account_payment_withholding_line.py:100-112` | `collectLiquidityAccountIds` | **Ported (collection)**, verified: deduplicated non-empty ids. |
| `_get_comodel_partner` | `models/account_payment_withholding_line.py:114-115` | none | **Out of scope**: an ORM accessor; the partner id is an input. |

### `account.move`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Move fields | `models/account_move.py:8-35` | none | **Out of scope**: storage, computes and the SQL expression field. |
| `_compute_withholding_total_amount` | `models/account_move.py:37-66` | `computeWithholdingTotalAmount` | **Ported (computation), verified**: invoice filter, withholding detection through tax groups, pkg-tax details, only withholding tax amounts, negation and move-currency rounding. The move line to base line conversion is the caller's (`prepareProductBaseLine`). |
| `_compute_deducted_withholding_amount` | `models/account_move.py:68-95` | `computeDeductedWithholdingAmount` | **Ported (computation), verified**: per-counterpart-move ratio, zero counterpart amounts skipped, withholding lines converted without rounding, sums. The partial grouping and `_convert` are caller inputs. |
| `_compute_residual_withholding_amount` | `models/account_move.py:97-103` | `computeResidualWithholdingAmount` | **Ported, verified**. |
| `_compute_sql_residual_withholding_amount` | `models/account_move.py:102-103` | `computeResidualWithholdingAmount` | **Ported (formula)**: the SQL expression itself is out of scope. |
| `_compute_withholding_net_residual_amount` | `models/account_move.py:105-111` | `computeWithholdingNetResidualAmount` | **Ported, verified**: positive residual deducted, otherwise the amount residual. |
| `_prepare_product_base_line_for_taxes_computation` | `models/account_move.py:113-121` | `prepareProductBaseLineWithholding` | **Ported (decision), verified**: origin payment and withholding taxes set the flag, the first withholding tax line name is reused. The base line itself is `addon-account`'s. |
| `_prepare_payments_widget_reconciled_info` | `models/account_move.py:123-126` | `reconciledInfoIsWithhold` | **Ported (flag)**: the widget payload itself is out of scope. |
| `is_withhold_entry` | `models/account_move.py:128-133` | `isWithholdEntry` | **Ported, verified**. |

### `account.payment.register`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Wizard fields | `wizards/account_payment_register.py:13-53` | none | **Out of scope**. |
| `default_get` | `wizards/account_payment_register.py:55-69` | `getDefaultWithhold` | **Out of scope** for the context dispatch; the mode itself is **Ported, verified**. |
| `_get_default_withhold` | `wizards/account_payment_register.py:71-79` | `getDefaultWithhold` | **Ported, verified**: positive residual, net residual, negative and empty. |
| `_compute_withholding_net_amount` | `wizards/account_payment_register.py:85-95` | `computeRegisterWithholdingNetAmount` | **Ported, verified**: edit rights, withholding-only zero, the subtraction. |
| `_compute_withholding_outstanding_account_id` | `wizards/account_payment_register.py:97-124` | `computeRegisterOutstandingAccount` | **Ported (decision), verified**: cleared for a pure payment, kept with a method payment account, latest payment account, current fallback. The search is caller-supplied. |
| `_compute_display_withholding` | `wizards/account_payment_register.py:126-152` | `computeDisplayWithholding` | **Ported (decision), verified**: refund inversion, matching taxes, multiple-entry hiding. The company grouping and tax search are caller inputs. |
| `_compute_withholding_line_ids` | `wizards/account_payment_register.py:154-181` | `withholdingLinesAction`, `prepareWithholdingLinesCommands` | **Ported (decision and diff), verified**: clear / compute once / keep, and the line diff. Batches and move base lines are caller inputs. |
| `_compute_withholding_hide_tax_base_account` | `wizards/account_payment_register.py:183-190` | `computeHideTaxBaseAccount` | **Ported, verified**. |
| `_compute_amount` | `wizards/account_payment_register.py:192-211` | `computeRegisterAmount` | **Ported (formula), verified**: early exit, early-payment-discount branch, unreconciled paid amount, the three withhold modes. Batches and totals-to-pay are caller inputs. |
| `_compute_show_payment_difference` | `wizards/account_payment_register.py:213-228` | `shouldHidePaymentDifference` | **Ported (decision), verified**: payment mode only, exact residual equality. The conversion is caller-supplied. |
| `_compute_journal_id` | `wizards/account_payment_register.py:230-240` | `journalDecision` | **Ported (decision), verified**: use general, delegate, keep. The journal search is caller-supplied. |
| `_compute_withholding_hide_name` | `wizards/account_payment_register.py:242-245` | `computeWithholdingHideName` | **Ported, verified**. |
| `_compute_available_journal_ids` | `wizards/account_payment_register.py:247-255` | `restrictAvailableJournalsToGeneral` | **Ported (decision)**: withholding-only restricts to general journals; the search and base compute are caller-supplied. |
| `_onchange_withholding_line_ids` | `wizards/account_payment_register.py:261-275` | `onchangeWithholdingLineIds` | **Ported (shared)**, verified through the payment method; the extra `can_edit_wizard` guard is a caller condition. |
| `_create_payment_vals_from_wizard` | `wizards/account_payment_register.py:281-305` | `checkCreatePaymentValues`, `withholdingLineCopyValues` | **Ported (payload), verified**: negative net refusal, copy without the wizard-only keys. Setting the outstanding account and creating the payment are out of scope. |
| `_get_total_amount_in_wizard_currency` | `wizards/account_payment_register.py:311-339` | `totalAmountInWizardCurrency` | **Ported, verified**: the four currency branches, edit-rights exit. `_convert` and the batches are caller inputs. |

### `account.payment.register.withholding.line`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `payment_register_id`, the comodel computes | `wizards/account_payment_register_withholding_line.py:17-24, 27-38, 79-97` | `computeWithholdingTypeTaxUse`; the rest none | **Out of scope** for relations, dependencies and propagation; the tax-use branch is shared and verified. |
| `_compute_comodel_percentage_paid_factor` | `wizards/account_payment_register_withholding_line.py:40-77` | `computeRegisterPaidFactor` | **Ported, verified**: no edit rights, withholding-only share, residual/split correction, zero full amount. A zero `moves_total_amount` throws like Odoo's division. |
| `_prepare_withholding_amls_create_values` | `wizards/account_payment_register_withholding_line.py:103-109` | `checkSinglePaymentRegister` + `prepareWithholdingAmlValues` | **Ported (payload check)**: the one-register assertion message; the payload is shared. |
| `_get_valid_liquidity_accounts` | `wizards/account_payment_register_withholding_line.py:115-127` | `collectLiquidityAccountIds` | **Ported (collection)**: deduplicated non-empty ids. |
| `_get_comodel_partner` | `wizards/account_payment_register_withholding_line.py:129-130` | none | **Out of scope**: an ORM accessor. |

### Remaining models and data

| Odoo 20 method / data | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_construct_tax_string` | `models/product_template.py:13-64` | `constructTaxString` | **Ported, verified**: included/excluded comparisons at the currency rounding, withheld amount through pkg-tax, the three labels and the empty-string fallback. `format_amount` is a callback; the accounting-data step before reading the tax details does not change the tax amounts and is not needed for the sum. |
| `withholding_tax_base_account_id` (company, settings) | `models/res_company.py:12-16`, `models/res_config_settings.py:12-15` | none | **Out of scope**: fields and settings wiring. |
| Demo chart templates | `demo/demo.py` | none | **Out of scope**: data loading. |
| Views, security, i18n, static assets | `views/`, `security/`, `i18n/`, `static/` | none | **Out of scope**: UI and access rules. |

## Verified versus unknown

Verified by the tests under
`packages/addon-l10n-account-withholding-tax/tests/`: the tax onchanges,
amount-type check and label override; the placeholder scenario of Odoo's
`test_placeholder_computation` (0001/0002, manual 0008, reset) and independent
sequences; the four original-amount branches; base/tax ratios; the two
constraints; refund detection; grouping-key equality; the command diff
(create, update, duplicate pruning, deletion, manual name, tax group,
aggregation, analytic split); the AML payload (tax negation and naming, base
aggregation and names, counterpart, tags, translation hook); the domain and the
display decisions; the payment sums, placeholder onchange, move wiring,
payment split and type/tax factor; the register defaults, net amount,
outstanding account, amount formula, difference hiding, journal decisions,
create checks, paid factor and wizard-currency total; the move withholding
total, deducted ratio, residuals and product base line decision; and the
product tax string with a withholding tax.

Unknown or not implemented:

- ORM constraint triggers, compute/store wiring, recordset iteration,
  translations and the `_()` interpolation (the English source strings are
  used, with a translation hook on the payload).
- Manual amounts: `_prepare_base_line_for_taxes_computation` returns them but
  `@odoo/pkg-tax` does not consume them, so a manually adjusted withholding
  amount is not reflected in the computed tax lines.
- The upstream steps of the journal-item payload (sequence numbering, base
  line computation, accounting data, tax-line preparation) are split between
  the caller, `@odoo/pkg-tax` and `addon-account`'s `computeMoveLineTaxLines`.
- Payment creation, move creation, reconciliation and the batches of the
  register wizard; the company and tax searches; currency conversion records.
- The `res.company` and settings fields, the chart demo data, views, security,
  translations and the static assets.
- The order of names joined in a base line name comes from a Python set in
  Odoo; insertion order is used here and only differs when a grouping key holds
  several lines.
- `code` taxes in the product tax string have no product or UoM fields to
  read (pkg-tax's formula context defaults them to zero).

Evidence: `odoo-old/addons/l10n_account_withholding_tax`
(`models/account_tax.py`, `models/account_withholding_line.py`,
`models/account_payment.py`, `models/account_payment_withholding_line.py`,
`models/account_move.py`, `models/product_template.py`,
`wizards/account_payment_register.py`,
`wizards/account_payment_register_withholding_line.py`, and the Odoo tests
`tests/test_account_withholding_amounts.py`,
`tests/test_account_withholding_flows.py`), plus
`packages/pkg-tax` and `packages/addon-account` for the reused layers.
