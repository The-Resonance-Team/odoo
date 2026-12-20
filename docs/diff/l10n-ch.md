# Switzerland localization behavior

`packages/addon-l10n-ch` ports the pure parts of Odoo 20's `l10n_ch` addon.
The public entry point is `packages/addon-l10n-ch/index.ts`; the modules under
`lib/` stay private. The port covers the Swiss QR-bill payload and its checks,
QRR/SCOR payment references, the invoice and wizard decisions, the chart-template
defaults and the VAT report structure. Recordsets, ORM fields, views, reports,
assets, security and translations are not ported, so no database or endpoint
behavior is claimed.

## QR-bill payload and checks

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `validate_qr_iban` | `l10n_ch/models/res_bank.py:20-34` | `validateQrIban` | **Ported, verified** for a valid QR-IBAN, a valid non-QR Swiss IBAN and a valid German IBAN. Odoo's `ValidationError` messages are returned in an `IbanCheck` result instead of raised. |
| `check_qr_iban_range` | `res_bank.py:36-40` | `checkQrIbanRange` | **Ported, verified** for QR and non-QR IIDs, null and a too-short IBAN. |
| `_compute_l10n_ch_qr_iban` | `res_bank.py:68-79` | `qrIbanFromAccountNumber` | **Ported, verified**: the sanitized number for a valid QR-IBAN, null otherwise. |
| `create`/`write` QR-IBAN branch | `res_bank.py:81-92` | `prepareQrIban` | **Ported, verified**: validate then format. The ORM write is out of scope. |
| `_compute_l10n_ch_display_qr_bank_options` | `res_bank.py:58-66` | `displayQrBankOptions` | **Ported, verified** for the partner/company/context precedence. The record relations are not modelled; the caller supplies the resolved codes. |
| `_l10n_ch_filter_text` | `res_bank.py:94-101` | `filterSwissQrText` | **Ported, verified** against `test_swissqr.py:190-231`: whitespace classes, the full allowed/rejected code-point sets, `None` and `False`. Python's whitespace set is reproduced exactly. |
| `_get_partner_address_lines` | `res_bank.py:188-211` | `partnerAddressLines` | **Ported, verified** for street/number split, street2 completion within 16 chars, street2 as street name and the 70/16/16/35 truncation. Street splitting is `splitStreet` from `@odoo/addon-base-address-extended`. |
| `_l10n_ch_get_qr_vals` | `res_bank.py:103-167` | `buildSwissQrValues` | **Ported, verified** against the whole payload of `test_swissqr.py:104-139` (NON), plus QRR, SCOR, free-communication truncation, amount formatting and newline removal. Amount `'{:.2f}'` uses `toFixed(2)`, so half-way ties can differ from Python's round-half-even (gap). |
| `_get_qr_code_generation_params` | `res_bank.py:174-186` | `swissQrGenerationParams` | **Ported, verified** for the fixed parameters (QR, 256x256, quiet 0, `ch_cross`, level M, newline-joined payload). Barcode rendering and the cross-mask drawing (`ir_actions_report.py`) are out of scope. |
| `_is_qr_reference` | `res_bank.py:214-221` | `isQrReference` | **Ported, verified** for a valid QRR, a spaced reference, a wrong check digit and a 26-digit reference. |
| `_is_iso11649_reference` | `res_bank.py:224-232` | `isIso11649Reference` | **Ported, verified** for three valid SCOR references (spaced and compact) and invalid ones. The modulo 97 is computed digit by digit, so it is exact; a non-base36 character returns false where Odoo raises `ValueError`. |
| `_l10n_ch_qr_debtor_check` | `res_bank.py:234-241` | `qrDebtorCheck` | **Ported, verified** for CH, LI, other countries and no debtor. Returns the message or null instead of the message or `False`. |
| `_get_error_messages_for_qr` (ch branch) | `res_bank.py:243-257` | `swissQrErrorMessages` | **Ported, verified** for no reason, a non-IBAN account, a missing CHF/EUR currency and a foreign debtor, including the `\r\n` join. Odoo compares currency records; this port compares the currency code. |
| `_check_for_qr_code_errors` (ch branch) | `res_bank.py:259-288` | `checkSwissQrCode` | **Ported, verified** for the creditor address, debtor address, QR-IBAN-without-QRR and debtor-country messages, in Odoo's order. |
| `_get_available_qr_methods` | `res_bank.py:290-293` | `SWISS_QR_METHOD`, `appendSwissQrMethod` | **Ported**: the base method list is another module's behavior; the Swiss entry (code `ch_qr`, "Swiss QR bill", sequence 10) is verified. |

Supporting Odoo utilities:

| Odoo utility | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `validate_iban` | `odoo/tools/bank_account_number.py:51-71` | `validateIban` | **Ported, verified** for valid CH/DE IBANs, empty, unknown country, wrong length/format and a wrong check digit. The big-integer modulo is streamed exactly. |
| `get_iban_part` | `bank_account_number.py:14-49` | `getIbanPart` | **Ported, verified** for the bank and check parts and an unknown kind. |
| `normalize_account_number` | `bank_account_number.py:95-97` | `normalizeAccountNumber` | **Ported, verified**; Python's Unicode word class is reproduced with `\p{L}\p{N}`. |
| `format_account_number` | `bank_account_number.py:99-116` | `formatAccountNumber` | **Ported** for the IBAN branch. The CLABE branch (Mexican) is out of scope; a value that is neither stays unchanged, as in Odoo. |
| `_map_iban_template` | `bank_account_number.py:120-192` | private table in `lib/iban.ts` | **Ported**, copied verbatim. Only the CH/LI/DE entries are exercised by tests. |
| `sanitize_account_number` | `odoo/addons/base/models/res_partner_bank.py:8-11` | `sanitizeAccountNumber` | **Ported, verified** including the underscore difference from `normalizeAccountNumber`. Empty returns `''` instead of `False`. |
| `mod10r` | `odoo/tools/business_data.py:88-98` | `mod10r` | **Ported, verified** for QRR vectors and non-digit passthrough. Only ASCII digits move the carry (Python also accepts other Unicode digits: gap). |

## Payment references and invoice decisions

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_qrr_number` | `l10n_ch/models/account_invoice.py:61-68` | `computeQrrNumber` | **Ported, verified** against both QRR vectors of `test_gen_qrr_reference.py` (short and longer than 26 digits). |
| `get_l10n_ch_qrr_number` | `account_invoice.py:45-59` | `getQrrNumber` | **Ported, verified** for a QR-IBAN with an invoice name and for each missing input. `test_wrong_currency` asserts False through ORM state this package does not model, so it is not claimed. |
| `space_qrr_reference` | `account_invoice.py:85-95` | `spaceQrrReference` | **Ported, verified**: five-digit blocks from the right, including Odoo's trailing space. |
| `space_scor_reference` | `account_invoice.py:97-101` | `spaceScorReference` | **Ported, verified**: four-character blocks from the left. |
| `_compute_l10n_ch_qr_is_valid` | `account_invoice.py:18-43` | `isSwissInvoiceQrValid` | **Ported, verified** for customer-invoice type, currency, debtor country, QR-IBAN draft/posted/reference states, Swiss company and the foreign-company QR-IBAN fallback. Related record fields are passed as plain values. |
| `_l10n_ch_dispatch_invoices_to_print` | `account_invoice.py:122-127` | `dispatchInvoicesToPrint` | **Ported, verified** for valid, invalid and unset flags. |
| `l10n_ch_action_print_qr` | `account_invoice.py:103-120` | `planSwissQrPrint` | **Ported, verified** for the non-customer error, the wizard branch and the report branch. The report rendering itself is out of scope. |
| `_process_reference_for_sale_order` | `l10n_ch/models/account_journal.py:14-23` | `processSaleOrderReference` | **Ported, verified** for the Swiss model (letters become decimal code points, then QRR). The `super()` behavior for other models is not ported: the input is returned unchanged (gap). |
| `_l10n_ch_reference_is_valid` | `l10n_ch/models/account_payment.py:24-36` | `isSwissPaymentReferenceValid` | **Ported, verified** for valid spaced/compact references, a wrong check digit, too short and non-digit input. ASCII digits only. |
| `_compute_l10n_ch_reference_warning_msg` | `account_payment.py:14-22` | `paymentReferenceWarning` | **Ported, verified** for the warning case and the inbound/foreign/plain-account exemptions. |
| `invoice_reference_model` selection | `account_journal.py:10-12` | `SWISS_INVOICE_REFERENCE_MODEL` | **Ported** as the `ch` value and label; the ondelete rewrite is ORM behavior and out of scope. |

## QR invoice wizard

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `default_get` and `determine_invoices_text` | `l10n_ch/wizard/qr_invoice_wizard.py:24-53` | `planSwissQrInvoiceWizard`, `determineInvoicesText` | **Ported, verified** for an empty selection, several companies, a non-Swiss company, the zero/one/many sentences and the four computed values. |
| `action_view_faulty_invoices` | `qr_invoice_wizard.py:62-93` | `faultyInvoicesAction` | **Ported** for the action dict: one invoice opens a form, several a filtered list. Posting the error to the chatter and the recordset domains are ORM behavior, out of scope. |
| `print_all_invoices` | `qr_invoice_wizard.py:55-60` | none | **Out of scope**: it only triggers the invoice report. |

## Chart template defaults

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_ch_template_data` | `l10n_ch/models/template_ch.py:10-13` | `CH_CHART_TEMPLATE_DEFAULTS.codeDigits` | **Ported** (`4`). |
| `_get_ch_res_company` | `template_ch.py:16-42` | `CH_CHART_TEMPLATE_DEFAULTS.company` | **Ported as data**: all 22 fields with their xmlid targets. The loader that writes them is out of scope. |
| `_get_ch_account_account` | `template_ch.py:45-51` | `CH_CHART_TEMPLATE_DEFAULTS.accounts` | **Ported as data**: `ch_coa_1210` stock expense/variation accounts. |
| `account.account`, `account.tax`, `account.tax.group`, `account.fiscal.position`, `account.asset` CSV definitions | `l10n_ch/data/template/*.csv` | none | **Gap**: the 240-account, 14-tax and related rows are not embedded. No loader consumes them in this package, and ORM loading is out of scope. |
| Cash-rounding post-init | `l10n_ch/__init__.py` | none | **Out of scope**: company configuration write. |
| Views, reports, security, demo and translations | `l10n_ch/{views,report,security,demo,i18n}` | none | **Out of scope**. |

## Tax report structure

`CH_TAX_REPORT` in `lib/tax-report.ts` represents
`l10n_ch/data/account_tax_report_data.xml` (605 lines): the `account.report`
header (name, root report `account.generic_tax_report`, country `base.ch`,
`allow_foreign_vat`, `availability_condition`), its single Balance column, and
all 44 `account.report.line` records with their parent, code, declared
hierarchy level, aggregation formula and 32 expressions (30 `tax_tags`, 2
`aggregation`; the two result lines carry `if_above(CHF(0))`).

| Area | Status |
| --- | --- |
| XML structure, codes, formulas | **Ported**, counts and formulas pinned by `tests/tax-report.test.ts` |
| Line display names and translations | **Out of scope** |
| Database rows and XML loader | **Out of scope** |
| Report engine (formula evaluation, rendering, PDF/XLSX export) | **Unknown / not built** |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-ch/tests/`: the whole Swiss QR
payload of `test_swissqr.py`, the QRR vectors of `test_gen_qrr_reference.py`,
the QR-IBAN/IBAN validators, the SCOR predicate, the filter-text code-point
vectors, the error-message branches, the invoice/wizard decisions, the chart
defaults and the tax report counts and formulas.

Unknown or not implemented:

- ORM fields, compute/store wiring, recordset iteration, access rules, company
  context, translations and the database loaders.
- Barcode drawing (`ch_cross` mask), PDF merging and QWeb reports.
- The full chart CSV bundle and its loading.
- Currency records: the port compares currency codes (EUR/CHF).
- Exact float rounding of `'{:.2f}'` at half-way ties, and non-ASCII digits in
  `mod10r`, the QRR name digits and the payment-reference regex.

Evidence: `odoo-old/addons/l10n_ch/models/*.py`,
`odoo-old/addons/l10n_ch/data/account_tax_report_data.xml`,
`odoo-old/addons/l10n_ch/tests/*.py`,
`odoo-old/odoo/tools/business_data.py`,
`odoo-old/odoo/tools/bank_account_number.py`,
`odoo-old/odoo/addons/base/models/res_partner_bank.py` and the tests under
`packages/addon-l10n-ch/tests/`.
