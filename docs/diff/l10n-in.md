# India localization behavior

`packages/addon-l10n-in` ports the pure, DB-free behavior of Odoo 20's
`l10n_in` addon. The public entry point is `packages/addon-l10n-in/index.ts`;
every module under `lib/` is private. Recordsets, ORM computes and writes,
searches, the GST portal/IAP calls, QWeb reports and the chart CSV data are not
ported, so no database or portal behavior is claimed.

## Method mapping

Status is per method, not general parity. "Ported, verified" means the listed
cases are covered by a test transcribed from the Odoo source or its tests.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `res.partner.check_vat_in` | `l10n_in/models/res_partner.py:240-248`, base `res_partner.py:2089-2101` | `checkVatIn` | **Ported, verified** for all six GSTIN shapes, the two EDI test numbers, wrong lengths and malformed values. |
| `_set_l10n_in_pan_tan_from_vat` | `res_partner.py:121-127` | `panFromGstin`, `tanFromGstin`, `panEntityType` | **Ported, verified** for a PAN GSTIN and Odoo's government TAN vector `07DELN10357E1DH`. PAN validation is python-stdnum's `stdnum.in_.pan` (length, shape, holder type, non-zero serial), not a checksum. |
| `_compute_l10n_in_gst_state_warning` | `res_partner.py:53-73` | `gstStateWarning` | **Ported, verified** for the '99' country warning, a mismatching state, a matching state, an unknown TIN, a non-Indian fiscal country and an invalid VAT. Returns the English source string; `_()` translation is not ported. |
| `_compute_display_pan_warning` | `res_partner.py:75-79` | `displayPanWarning` | **Ported, verified**. |
| `onchange_vat` | `res_partner.py:226-235` | `vatOnchangePlan` | **Ported, verified**. The ORM writes are returned as a plan. |
| `l10n_in.pan.entity._compute_type` | `l10n_in_pan_entity.py:82-89` | `panEntityType` | **Ported, verified** for every holder-type key and an invalid PAN. |
| `l10n_in.pan.entity._check_pan_name` | `l10n_in_pan_entity.py:53-60` | `panValidationMessage` | **Ported, verified**. The `import_file` context bypass is left to the caller. |
| `_compute_l10n_in_gst_treatment` | `account_invoice.py:101-112`, `res_partner.py:21-32` | `computeGstTreatment`, `computeMoveGstTreatment` | **Ported, verified** for a set treatment, foreign country, valid and invalid VAT, a missing country, and the draft/Indian-only guard. |
| `_l10n_in_get_b2b_gst_treatments` | `account_invoice.py:566-568` | `B2B_GST_TREATMENTS` | **Ported**. |
| `_get_gst_group_refs` | `company.py:84-95` | `GST_GROUP_REFS` | **Ported**. |
| `_update_l10n_in_gst_taxes` | `company.py:207-248` | `planGstTaxActivation` | **Ported, verified** for regular, composition and unregistered, and for child-tax activation. Returns activate/deactivate ids instead of writing `active`. |
| `_update_l10n_in_gst_registration_type` | `company.py:190-194` | `gstRegistrationTypeFromVat` | **Ported, verified** for every guard. |
| `_inverse_l10n_in_gst_registration_type` (tax defaults) | `company.py:111-127` | `defaultTaxesForRegistrationType` | **Ported**. |
| `_compute_l10n_in_hsn_code_digit` | `company.py:152-159` | `hsnCodeDigit` | **Ported, verified**. |
| `_compute_force_restrictive_audit_trail` | `company.py:128-134` | `forceRestrictiveAuditTrail` | **Ported**. Null means the standard compute keeps its value. |
| `_compute_qr_code` | `company.py:96-102` | `qrCodeFlag` | **Ported**. |
| no-ITC tax name search | `company.py:224-228` | `isNoItcTaxName` | **Ported, verified** against SQL LIKE semantics. |
| `_compute_l10n_in_state_id` | `account_invoice.py:113-133` | `computePlaceOfSupply` | **Ported, verified** for shipping-partner selection, commercial-entity mismatch, state fallbacks, foreign country/state, purchase journal and non-Indian moves. |
| `_get_fiscal_state` and its `grouped` call | `account_invoice.py:134-190` | `fiscalStateForMove`, `groupMovesByFiscalState` | **Ported, verified** for partner positions, SEZ, sale TIN 96, purchase comparisons and grouping order. The fiscal-position search itself (`_get_fiscal_position`) stays in `addon-account`. |
| `_get_l10n_in_tax_tag_ids` | `account_move_line.py:72-85` | `GSTR_TAG_REFS` | **Ported, verified**. |
| `get_sales_section` | `account_move_line.py:108-220` | `saleGstrSection` | **Ported, verified** for Odoo's SEZ, export, B2B RCM, B2CL and credit-note scenarios, plus B2CS, the 2024-11-01 threshold change, composition, ECO and deemed export. |
| `get_purchase_section` | `account_move_line.py:222-311` | `purchaseGstrSection` | **Ported, verified** for B2B/RCM bills, B2C RCM, CDNUR, imports of goods and services, zero-rated lines and composition. |
| `_get_l10n_in_gstr_section` | `account_move_line.py:87-321` | `gstrSections` | **Ported, verified** for the Indian sale/purchase line filters, display types and the `{**sale, **purchase}` merge order. |
| `_get_l10n_in_invoice_label` | `account_invoice.py:620-640` | `invoiceLabel` | **Ported, verified** for Odoo's `test_invoice_label.py` vectors plus overseas, SEZ, composition and null tax types. |
| `_onchange_name_warning` | `account_invoice.py:191-216` | `gstSequenceWarning` | **Ported, verified** for length, allowed characters, null names and the non-Indian/non-sale guards. |
| `_l10n_in_extract_digits` | `account_invoice.py:558-563` | `extractDigits` | **Ported, verified**. |
| `_l10n_in_is_service_hsn` | `account_invoice.py:570-572` | `isServiceHsn` | **Ported, verified**. |
| `_l10n_in_check_invalid_hsn_code` | `account_move_line.py:59-71` | `hsnCodeError` | **Ported, verified** for missing, malformed and valid codes. Returns a code and the English message where Odoo returns False or a translated string. |
| `_compute_l10n_in_hsn_warning` | `product_template.py:22-41` | `productHsnWarning` | **Ported, verified** for each digit suffix, invalid shapes, non-sale products and zero digit settings. |
| `_compute_l10n_in_warning` HSN branch | `account_invoice.py:250-295` | `invalidInvoiceHsnLineIds` | **Ported, verified** for the line selection, B2C skip, origin ids and the registration/digit guards. The rest of the warning dictionary is a view/action concern and is out of scope. |
| `_l10n_in_get_hsn_summary_table` | `account_tax.py:65-141` | `hsnSummary` | **Ported, verified** against the grouping, rate, quantity, untaxed amount, flags and column count of Odoo's `test_hsn_summary.py` vectors. Takes already-computed tax details. |
| `_compute_l10n_in_gst_tax_type` | `account_tax.py:35-55` | `gstTaxType` | **Ported, verified** for the igst, cgst, sgst, cess order. |
| `_l10n_in_prepare_tax_details` grouping key | `account_invoice.py:503-547` | `gstLineCode`, `gstReverseChargeForTax` | **Ported, verified** for zero amounts, cess/state cess, non-ad-valorem, the unbroken cgst/sgst/igst loop, reverse charge and the overseas/SEZ IGST override (including `all([])`). |
| `_get_l10n_in_tax_details_by_line_code` | `account_invoice.py:581-594` | `gstTaxDetailsByLineCode` | **Ported, verified** for first-rate retention, amount summation and the reverse-charge flag. |
| `_l10n_in_round_value` | `account_invoice.py:574-577`, `odoo/tools/float_utils.py` | `jsonFloatRound`, `floatRound`, `floatIsZero` | **Ported, verified** for IEEE-754 ties, arbitrary rounding factors, every rounding method and zero epsilon. `json_float_round`'s decimal repr is not ported: the rounded number is returned. |
| `_generate_qr_code` (UPI branch) | `account_invoice.py:464-480` | `shouldGenerateUpiQr`, `upiPaymentUrl` | **Ported, verified** for the condition, the reference fallback and exact URLs. Barcode image and data URI are not ported; Python float stringification is only approximated for extreme values. |
| `_l10n_in_get_invoice_totals_for_self_invoice` | `account_invoice.py:348-386` | `adjustTaxTotalsForSelfInvoice` | **Ported, verified** for positive-side tax per reverse-charge group, total adjustment, deep copy and untouched non-RC groups. A missing tax-group line is skipped where Odoo would raise KeyError. |
| `_get_starting_sequence` (self invoice) | `account_invoice.py:387-397` | `startingSequence` | **Ported, verified**. The standard sequence stays in the account package (null). |
| `_post` GST checks | `account_invoice.py:422-457` | `gstPostingIssue` | **Ported, verified** for missing TIN, missing company state, required partner GSTIN, consumer treatment and the non-Indian/non-sale guards. Returns the issue instead of raising. |
| PAN entity partner domain | `l10n_in_pan_entity.py:25-32` | `panEntityPartnerDomain` | **Ported, verified**. |
| Reseller partner domain | `account_invoice.py:54-58` | `resellerPartnerDomain` | **Ported, verified**. |
| `action_l10n_in_verify_gstin_status` (response mapping) | `res_partner.py:136-224` | `gstinStatusOutcome` | **Ported, verified** for active, cancelled with/without effective date, the test-environment suffix, invalid-GSTIN, generic and no-credit errors, against the mocked responses of `test_check_status.py`. The IAP call, bus notification, ORM writes and the Python dict repr inside the default error message are not ported. |
| `_l10n_in_get_partner_vals_by_vat` (pure part) | `res_partner.py:250-261` | `gstPartnerValues` | **Ported, verified** for unknown-field filtering, country/state id normalization and the treatment default. The GST portal enrichment (`enrich_by_gst`) is not ported. |
| `_commercial_fields` | `res_partner.py:236-238` | `COMMERCIAL_FIELDS_EXTENSION` | **Ported**. |
| `_get_onboarding_action_data` | `account_journal.py:20-26` | `onboardingActionDecision` | **Ported, verified** for regular, composition and unregistered Indian companies and a non-Indian company. |
| `_get_in_template_data`, `_get_in_sch3_template_data` | `template_in.py:8-21` | `IN_CHART_TEMPLATES` | **Ported, verified**. |
| `_get_in_res_company` | `template_in.py:22-49` | `IN_COMPANY_DEFAULTS` | **Ported, verified** for the field count and representative refs/literals. |
| `_get_in_account_cash_rounding` | `template_in.py:50-60` | `IN_CASH_ROUNDING` | **Ported**. |
| `_get_in_account_fiscal_position` | `template_in.py:61-117` | `inFiscalPositions` | **Ported, verified** for the main-company six positions, names, sequences, states, notes, branch prefix and the parent-only two-position case. |
| `_get_l10n_in_fiscal_tax_vals` | `template_in.py:119-133` | `inFiscalTaxXmlIds` | **Ported, verified** for every branch, counts and endpoints. |
| `_get_in_account_journal` | `template_in.py:189-202` | `IN_JOURNALS` | **Ported**. |
| `account.tax.group-in.csv` | `data/template/account.tax.group-in.csv` | `IN_TAX_GROUPS` | **Ported** as typed data: 10 rows. |
| `res_country_state_data.xml` TINs | `data/res_country_state_data.xml` | `IN_STATE_TINS` | **Ported** as typed data: 38 TIN prefixes. |
| `res.config.settings.get_values` (GSP) | `res_config_settings.py:172-182` | `gspProvider` | **Ported, verified**. |
| `_l10n_in_is_first_time_setup` | `res_config_settings.py:156-171` | `isFirstTimeSetup` | **Ported, verified**. |
| `l10n_in_edi_buy_iap` guard | `res_config_settings.py:117-136` | `ediBuyCreditsAllowed` | **Ported, verified**. The action/URL is out of scope. |
| `set_values` feature propagation | `res_config_settings.py:83-107` | `inFeatureColumns` | **Ported, verified**. The SQL column creation is a storage concern. |
| `account.payment.register.default_get` | `wizard/account_payment_register.py:8-25` | `paymentRegisterWithhold` | **Ported, verified**. |
| `account.payment.register._compute_journal_id` | `wizard/account_payment_register.py:26-32` | `withholdingJournalId` | **Ported, verified**. |
| `account.move.reversal` adjustment type | `wizard/account_move_reversal.py:17-31` | `showAdjustmentType`, `reversalAdjustmentType` | **Ported, verified**. |
| `_compute_l10n_in_adjustment_type` | `account_invoice.py:332-343` | `adjustmentTypeForMove` | **Ported, verified**. |
| `_init_options_buttons` | `l10n_in_report_handler.py:6-17` | `filterReportButtons` | **Ported, verified**. The report engine and UI are out of scope. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-in/tests/`: GSTIN shapes and
test numbers, PAN/TAN derivations, state and PAN warnings, GST treatment,
registration and tax-activation plans, place of supply and fiscal-state
grouping, every GSTR-1/2 section branch listed above, invoice label and GST
sequence warnings, HSN helpers and summary vectors, GST tax type and line
codes, reverse-charge override, tax-details aggregation, Odoo float rounding,
UPI payloads, self-invoice totals and sequences, posting checks, chart-template
data and fiscal-position tax lists, settings and wizard decisions and the two
Odoo domains.

Unknown or not implemented:

- ORM fields, compute/store wiring, recordset iteration, access rules,
  constraints and translations. The English source strings are returned
  where Odoo returns a translated message.
- The GSTIN status check through IAP (network), the GST e-invoice/e-waybill
  flows and their token handling: the IAP client, endpoints, JSON-RPC and bus
  notifications are not ported.
- E-invoice/IRP export decisions: the IRP integration lives in the separate
  `l10n_in_edi`/`l10n_in_ewaybill` addons, not in `l10n_in`; the hooks here
  (`_l10n_in_get_bill_from_irn`, `_l10n_in_get_warehouse_address`) are empty
  overrides that return False.
- The chart CSV data (accounts, taxes, fiscal positions, port codes, UoM
  codes), their ORM loading, the chart post-init hooks and the branch journal
  assignment.
- QWeb invoice reports, views, menus, assets, the GST report engine and the
  TCS/TDS report XML declarations (reports are out of scope; their structure
  is declarative data, not behavior).
- Sequence generation and storage, payment creation, journal assignment and
  every other write returned as a plan.
- The fiscal-position search (`_get_fiscal_position`) and its partner
  matching, which belong to `addon-account`/`pkg-tax`.
- The GST portal flow around `gstinStatusOutcome`: the IAP JSON-RPC call, the
  bus no-credit notification, the chatter message post, the verified-date
  write and the returned client action. The response mapping itself is ported.

Evidence: `odoo-old/addons/l10n_in/models/`,
`odoo-old/addons/l10n_in/data/`, `odoo-old/addons/l10n_in/tests/`,
`odoo-old/odoo/addons/base/models/res_partner.py`,
`odoo-old/odoo/tools/float_utils.py` and `stdnum.in_.pan` (python-stdnum), plus
the tests under `packages/addon-l10n-in/tests/`.
