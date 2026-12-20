# Thailand localization behavior

`packages/addon-l10n-th` ports the pure, database-free behavior of Odoo 20's
`l10n_th` addon (pinned at `67611077d3ee`). The public entry point is
`packages/addon-l10n-th/index.ts`; every implementation file stays private
under `lib/`. The package exposes plain data and functions over plain
objects: recordsets, ORM fields, chart loading, views and report rendering
are not ported, so no database or endpoint behavior is claimed.

## Chart data

`lib/bundle.json` is generated once by `generate/bundle.ts` from the Odoo
template CSVs; `lib/bundle.ts` is its typed surface. `generate/bundle.ts`
asserts every count, so drift fails loudly.

| Template source | Rows | Rewrite representation |
| --- | --- | --- |
| `account.account-th.csv` | 145 accounts | `TH_ACCOUNTS` (xmlid, code, translated name/description, type, reconcile, non-trade, tag xmlids) |
| `account.tax.group-th.csv` | 9 groups | `TH_TAX_GROUPS` (name en/th, country, sequence) |
| `account.fiscal.position-th.csv` | 5 positions | `TH_FISCAL_POSITIONS` (name, sequence, auto-apply, VAT required, country) |
| `account.tax-th.csv` | 48 taxes, 194 repartition lines, 128 tag names, 74 position links | `TH_TAXES` (amount, type, group, exigibility, scope, withholding flag, income type, cash-basis account, repartition lines with tags and accounts) |

The chart template module adds the pure values of
`models/template_th.py`: `TH_CODE_DIGITS` ('6'), `TH_COMPANY_DEFAULTS`
(the 22 `res.company` defaults, resolved by `resolveThCompanyDefaults`
with Odoo's drop-and-warn behavior for a missing reference) and
`TH_SEQUENCES` (the two no-gap tax invoice sequences).
`thTaxAccountClosure` returns the accounts the taxes reference, in
first-reference order. `thFiscalPositionTaxLinks` and
`thTaxMapForFiscalPosition` derive the `map_tax` links from
`fiscal_position_ids` + `original_tax_ids`.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_th_template_data` | `models/template_th.py:11-14` | `TH_CODE_DIGITS` | **Ported** as data. |
| `_get_th_res_company` | `models/template_th.py:16-49` | `TH_COMPANY_DEFAULTS`, `resolveThCompanyDefaults` | **Ported** as data + resolution. The ORM write and its delayed second pass are out of scope. |
| `_get_th_ir_sequence` | `models/template_th.py:51-68` | `TH_SEQUENCES` | **Ported** as data. Sequence creation is out of scope. |
| `_compute_is_company` | `models/res_partner.py:32-37` | `computeIsCompanyTh` | **Ported, verified** with the Odoo test's TH company (VAT starting 0) and TH individual (citizen ID), plus no-VAT and non-TH cases. |
| `_compute_l10n_th_branch_name` | `models/res_partner.py:39-47` | `computeThBranchName` | **Ported** for a branch code, '00000', no code, a non-company and a non-TH partner. The additional-identifier store is not modelled. |
| `_compute_l10n_th_address_no_country` | `models/res_partner.py:49-58` | `computeThAddressNoCountry` | **Ported** for TH and non-TH addresses, including the empty string. `address_inline` assembly is out of scope. |
| `_get_vat_required_valid` | `models/res_partner.py:60-67` | `thVatRequiredValid` | **Ported**. The base result (`has_vat`) and fiscal-position matching live in `pkg-tax`; the TH positions' `vat_required` flags are in the bundle. |
| `_check_th_proxy` | `models/res_bank.py:18-36` | `checkThProxy` | **Ported** for the three identifier types, 'none', unset, an unsupported type and the Tax ID / mobile formats. Returns Odoo's `ValidationError` message; the constraint trigger is not ported. |
| `_get_emv_qr_code_names` | `models/res_bank.py:38-40` | `emvQrCodeName` | **Ported** for TH ('PromptPay QR Code') and non-TH. The `_()` translation wrapper is not ported. |
| `_compute_country_proxy_keys` | `models/res_bank.py:42-46` | `countryProxyKeys` | **Ported** for TH and non-TH. |
| `_compute_display_qr_setting` | `models/res_bank.py:48-52` | `displayQrSetting` | **Ported** for TH and non-TH. The company context dependency is not modelled. |
| `_get_merchant_account_info` | `models/res_bank.py:54-67` | `thMerchantAccountInfo`, through `buildThEmvQrPayload` | **Ported, verified** against the whole Odoo payload vector, the three proxy mappings and the mobile 0→66 / 13-digit normalization. Non-TH returns null (base behavior); an unmappable type returns null where Odoo would raise `KeyError` (unreachable through its error check). |
| `_get_error_messages_for_qr` | `models/res_bank.py:69-76` | `thQrErrorMessage` | **Ported** for a non-THB currency and THB. Non-TH accounts return null here (another localization or the base module owns them). |
| `_check_for_qr_code_errors` | `models/res_bank.py:78-84` | `checkThQrCode` | **Ported** for the TH branch (unsupported or unset proxy type). The base missing-city/identifier checks are in `addon-account-qr-code-emv`. |
| `_onchange_l10n_th_income_tax_type_dependencies` | `models/account_tax.py:37-42` | `thIncomeTaxTypeAfterDependencyChange` | **Ported** for the applicable case and each reset trigger. |
| `_onchange_l10n_th_income_tax_type` | `models/account_tax.py:44-50` | `thIncomeTaxTypeOthersAfterChange` | **Ported** for 'others' and another type. |
| `_get_name_invoice_report` | `models/account_move.py:30-34` | `thInvoiceReportName` | **Ported** for TH and non-TH. |
| `_l10n_th_get_credit_debit_note_amounts` | `models/account_move.py:40-72` | `getThCreditDebitNoteAmounts` | **Ported, verified** with the Odoo PDF-report test amounts (first/second credit note, debit notes, mixed chain, draft note). Dates are ISO strings and names compare like Python's ASCII ordering. |
| `_get_th_moves_domain` | `models/account_move.py:74-82` | `getThMovesDomain` | **Ported** as a leaf list (implicit AND equals `Domain.AND`). |
| `_get_exigible_invoice_lines` | `models/account_move.py:84-98` | `isThExigibleInvoiceLine`, `flattenThTaxesHierarchy` | **Ported** for product and non-product lines, group taxes, non-matching exigibility and withholding-only taxes. |
| `_get_th_tax_invoice_base_lines` | `models/account_move.py:100-116` | `getThTaxInvoiceBaseLines` | **Ported** through `pkg-tax` (withholding taxes excluded through the filter, details added and rounded) plus the product-UoM quantity conversion. |
| `_get_th_tax_invoice_totals` | `models/account_move.py:118-147` | `getThTaxInvoiceTotals` | **Ported** per exigibility, per tax group, in first-seen order. |
| `_get_th_tax_invoice_line_data` | `models/account_move.py:149-179` | `getThTaxInvoiceLineData` | **Ported** for the line fields, the ratio, the document tax mode and the unscaled included total. |
| `_update_or_create_l10n_th_tax_invoice` | `models/account_move.py:181-217` | — | **Out of scope**: ORM create/write and state writes. |
| `_create_l10n_th_tax_invoices_from_caba_entries` | `models/account_move.py:196-268` | `getThCashBasisTaxGroupAmounts` | **Partial**: the tax-line per-group absolute aggregation is ported; the CABA record planning, partial ratio and tax invoice values are out of scope. |
| `_reverse_moves`, `_cancel_l10n_th_tax_invoices` | `models/account_move.py:270-311` | — | **Out of scope**: state writes. |
| `_post`, `button_draft`, `button_cancel` | `models/account_move.py:313-357` | — | **Out of scope**: ORM hooks and state writes. |
| `_compute_reference`, `create` (sequence walk), `action_print_tax_invoice_pdf` | `models/l10n_th_tax_invoice.py:100-112` | `thTaxInvoiceSequenceCode`, `selectThTaxInvoiceSequence`, `TH_REPORT_TAX_INVOICE_XMLID` | **Partial**: sequence-code choice, company-hierarchy walk and first-match rule are ported; `ir.sequence` numbering and the report dispatch are out of scope. |
| `_get_tax_invoice_document_title` | `models/l10n_th_tax_invoice.py:71-88` | `getThTaxInvoiceDocumentTitle` | **Ported** for posted/draft/cancelled, payment-linked and a False number. |
| `_compute_l10n_th_wth_condition` (payment) | `models/account_payment.py:32-41` | `computeThWthCondition` | **Ported** for the default, a manual value, 'payment' withholding and a non-TH payment. |
| `action_l10n_th_print_50_tawi` | `models/account_payment.py:47-52` | `TH_REPORT_50_TAWI_XMLID` | **Partial**: the report xmlid is recorded; the report action is out of scope. |
| `action_download_50_tawi_bulk` | `models/account_payment.py:54-110` | `isThTawiEligible`, `filterThTawiPayments`, `thTawiReportFilename`, `thTawiInvalidMessage`, `TH_TAWI_NO_ELIGIBLE_MESSAGE` | **Partial**: eligibility, split, filename and messages are ported; PDF rendering, attachments and the ZIP download are out of scope. |
| `_compute_l10n_th_wth_condition` (wizard) | `wizards/account_payment_register.py:31-40` | `computeThWthCondition` with `canEditWizard` | **Ported** including the wizard's extra condition. |
| `_create_payment_vals_from_wizard` | `wizards/account_payment_register.py:43-55` | `thWthConditionForPaymentVals` | **Ported** decision only. |
| `_get_report_values` | `report/report_tawi.py` | — | **Out of scope**: report rendering; the Thai/English fallback needs the language tables. |
| `_preserve_tag_on_taxes` | `__init__.py:9-11` | — | **Out of scope**: chart loading hook. |
| paperformat, views, security, demo, i18n | `data/`, `views/`, `security/`, `demo/`, `i18n/` | — | **Out of scope**: UI and data loading. |

## P.P. 30 VAT report structure

`lib/tax-report.ts` encodes `data/account_tax_report_data.xml` as
`TH_TAX_REPORT`: the report header (name en/th, country TH, root
`account.generic_tax_report`, foreign VAT allowed, country availability),
one Balance column, 16 lines and 18 expressions. Every formula is verbatim,
with its engine, subformula, date scope and carryover target. The line
hierarchy is kept through `parentXmlid`, and `aggregationFormula` records
the one line (4. Taxable sales amount) that has no expression of its own.

| Area | Status |
| --- | --- |
| XML structure and formulas | **Ported**, counts and cross-references pinned by `tests/tax-report.test.ts` |
| Database rows | **Out of scope**: no loader |
| Report engine (formula evaluation, rendering) | **Unknown / not built**: no engine consumes the structure |
| PDF/XLSX export and UI | **Not built** |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-th/tests/`: every bundle
count and the VAT/WHT/service/cash-basis rows; the chart defaults resolution
and its unresolved-reference branch; the tax account closure; the fiscal
position tax map; the partner helpers with the Odoo test cases; the whole
PromptPay payload vector from `test_l10n_th_emv_qr.py`; the income-type
onchanges; the P.P. 30 structure and its reference graph; tax invoice
totals, printed lines, exigibility filtering, withholding exclusion, UoM
conversion, cash-basis aggregation, title and sequence walk; the
credit/debit note amounts from the Odoo test; and the withholding / 50 Tawi
decisions.

Unknown or not implemented:

- Every ORM model, field, compute/store wiring, constraint trigger, access
  rule, company context and translation.
- Chart loading (accounts, taxes, groups, positions, sequences, company
  defaults), the post-init tag-preservation hook and the tax invoice
  create/post/reverse/cancel state machine.
- Tax invoice numbering (`ir.sequence`), PDF rendering, 50 Tawi report and
  the ZIP download controller.
- The P.P. 30 report engine and its carryover storage.
- Full floating-point parity for the credit/debit note sums (plain JS
  numbers, like Odoo's Python floats) and non-ASCII name ordering.

Evidence: `odoo-old/addons/l10n_th` at `67611077d3ee`, its tests
(`test_res_partner.py`, `test_fiscal_position.py`, `test_l10n_th_emv_qr.py`,
`test_l10n_th_tax_invoice.py`, `test_wth_payment.py`,
`test_credit_debit_note_pdf_report.py`), `odoo-old/addons/account` (chart
template, tax computation, report fields), and the tests under
`packages/addon-l10n-th/tests/`.
