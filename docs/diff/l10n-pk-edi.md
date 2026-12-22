# Pakistan EDI

## Scope

Odoo 20 `l10n_pk_edi` is Pakistan's FBR e-invoicing: the invoice fields and
status, the FBR JSON payload (envelope plus per-line items), the export
validation alerts, the IAP response handling, the SRO models and the sandbox
scenario runner.

The rewrite adds `packages/addon-l10n-pk-edi`: one root entry point,
`packages/addon-l10n-pk-edi/index.ts`, with `lib/` private. Tests import only
that root file. It imports `@odoo/addon-account` through its entry point for
`prepareProductBaseLine`, `@odoo/pkg-tax` for the tax computation and
`floatRepr`, and `@odoo/pkg-currency` for `floatRound`/`roundCurrency`;
it is declared in tier 4 of `.dependency-cruiser.cjs` because it imports an
addon.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_pk_edi/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-l10n-pk-edi` and unit-tested; it
does not mean the ORM wiring, views, data, controllers or DML around it are
ported. Odoo's `False` is kept as `false` where it reaches the JSON payload,
and ORM records are passed as plain values.

## Method mapping

### `account.move` (`models/account_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `FBR_UOM_CODE_OTHERS`, `PROVINCE_FBR_NAMES` | `13-23` | `FBR_UOM_CODE_OTHERS`, `PK_PROVINCE_FBR_NAMES` | **Ported** as data; the province names are exercised through `buildPkInvoicePayload` (SINDH). |
| Invoice and EDI fields | `32-57` | `PK_EDI_STATUSES` only | **Out of scope**: storage and the related field. The status selection labels are kept as data. |
| `button_draft` | `59-63` | `pkStatusAfterDraft` | **Ported** decision ('to_send'); the write is the caller's. |
| `_compute_show_reset_to_draft_button` | `65-81` | `pkShowResetToDraft` | **Ported** for the PK override: only a PK company's `sent_test` move is re-decided, to test mode or no reference. |
| `_get_name_invoice_report` | `83-89` | none | **Out of scope**: report routing (the ledger entry for reports). |
| `_l10n_pk_edi_qr_code` | `91-101` | none | **Out of scope**: barcode generation and image data URI. |
| `_generate_qr_code` | `103-112` | none | **Out of scope**: report QR selection. |
| `_group_by_error_code` | `114-122` | `pkMoveError` | **Ported**: a refunding out invoice with a debit origin and no reason. |
| `_l10n_pk_edi_export_check` | `124-139` | `pkMoveExportCheck` | **Ported** alert grouping and message. The records action record is a `PkAlertAction` descriptor, not an ORM action (see `pkCompanyExportCheck` for the settings target). |
| `_l10n_pk_edi_default_enable` | `141-156` | `pkDefaultEnable` | **Ported**: posted, PK country, company enabled, typed invoice, status `to_send` or `failed`. |
| `_l10n_pk_edi_tax_details_by_line` | `158-166` | `aggregatePkTaxDetails` | **Ported**: bucket by tax group, append rates, sum amounts. |
| `_l10n_pk_edi_tax_values` | `167-203` | `computePkLineTaxValues`, `pkTaxValues` | **Ported** through `prepareProductBaseLine` and pkg-tax's `computeBaseLinesTaxDetails` with `calculateWithholdingTaxes`; `l10n_pk_is_further_tax` is supplied as a tax-id set. Extra tax has no bucket, as in Odoo. |
| `_get_l10n_pk_edi_invoice_type` | `205-211` | `pkInvoiceType` | **Ported**. |
| `_get_l10n_pk_edi_line_details` | `212-276` | `buildPkInvoiceLine`, `buildPkInvoiceLines`, `pkLineRate`, `formatPkHsCode` | **Ported** for the payload fields, the display-type filter, the rate rules (3rd Schedule retail measurement, fixed override, nominal list) and `json_float_round`. The selection labels are the English source strings: translations are not ported. |
| `_l10n_pk_edi_sale_type_rate_overrides` | `278-284` | `PK_SALE_TYPE_RATE_OVERRIDES` | **Ported** as data (sale type '81' is 'Exempt'). |
| `_l10n_pk_edi_format_hs_code` | `286-289` | `formatPkHsCode` | **Ported**. |
| `_l10n_pk_edi_generate_invoice_json` | `291-332` | `buildPkInvoicePayload`, `karachiTimeOfDay` | **Ported**: envelope values, buyer placeholder, registration label, scenario id in test mode, debit-note reference/reason and the sandbox `*test*` suffix. The Karachi clock uses `Intl` with `Asia/Karachi` (UTC+5 today) instead of Odoo's `context_timestamp`. |
| `_l10n_pk_edi_handle_response` | `334-346` | `pkResponseOutcome`, `pkResponseMessage` | **Ported** for the decision, status and the escaped chatter HTML. The status write and `message_post` are the caller's. |
| `_l10n_pk_edi_send` | `348-400` | `pkStatusAfterSend`, `mapIapError`, `parsePkResponse` | **Gap**: the HTTP calls to the IAP validate/post endpoints, the token precheck error and the ORM writes are not ported. The success status ('sent' or 'sent_test') and the response/error mapping are. |

### `account.move.line` (`models/account_move_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| EDI fields | `8-35` | none | **Out of scope**: storage and the related one2many. |
| `_compute_l10n_pk_edi_from_product` | `37-44` | `pkLineProductDefaults` | **Ported**: on a draft PK line all three values are copied from the product; elsewhere nothing changes (null). |

### `account.move.send` (`models/account_move_send.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_is_l10n_pk_edi_applicable`, `_is_l10n_pk_edi_test_applicable` | `8-15` | `pkEdiApplicability` | **Ported**: eligibility split by test mode. |
| `_get_all_extra_edis` | `17-36` | `PK_EXTRA_EDI_LABELS`, `pkEdiApplicability` | **Ported** labels and applicability; the EDI option registry is ORM. |
| `_get_alerts` | `38-52` | `hasPkExtraEdi`, `collectPkExportAlerts` | **Ported**: the selection test and the five checks merged in Odoo order. Action records are descriptors. |
| `_call_web_service_before_invoice_pdf_render` | `54-72` | `pkSendErrorPayload` | **Ported** error payload; sending and the commit are out of scope. |

### `account.tax` (`models/account_tax.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_pk_edi_total_tax_group` | `7-13` | `pkTotalTaxGroup` | **Ported**: withholding, then further tax, then sales tax. |

### `l10n_pk_edi.sro` / `l10n_pk_edi.sro.item` (`models/l10n_pk_edi_sro.py`, `models/l10n_pk_edi_sro_item.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| SRO fields | `l10n_pk_edi_sro.py:7-14` | none | **Out of scope**: storage. |
| `_constraint_sro_name` | `l10n_pk_edi_sro.py:15-31` | `duplicateSroNamesError` | **Ported** decision and message, including the read_group domain scope (`existing` rows) and 'Unnamed'. The constraint trigger is not ported. |
| SRO item fields | `l10n_pk_edi_sro_item.py:5-10` | none | **Out of scope**: storage. |
| `_constraint_sro_item_name` | `l10n_pk_edi_sro_item.py:12-16` | `duplicateSroItemNameError`, `sroItemNameTaken` | **Ported** decision and message. Empty names compare equal like Python; the item itself is skipped. |

### `iap.account` (`models/iap_account.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `IAP_ERROR_MESSAGE` | `14-21` | `PK_IAP_ERROR_MESSAGES` | **Ported** as data. |
| `_l10n_pk_edi_compose_error_response` | `28-40` | `composePkErrorResponse` | **Ported**; the logger call is not. |
| `_l10n_pk_edi_parse_response` | `42-89` | `parsePkResponse` | **Ported** all branches with Python truthiness: transport error with validation detail or fault/message fallback, business validation with code/error/status errors, and the fixed fallback message. A raw string `error` is read as its message; Odoo would raise on it, but `_l10n_pk_connect_to_server` normalizes one locally before the same read. |
| `_l10n_pk_connect_to_server` | `91-131` | `iapErrorCode`, `mapIapError` | **Gap**: the JSON-RPC call, endpoint and timeout are not ported. The pure error normalization and known-code mapping are. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| System parameter fields and their compute/inverse | `10-48` | none | **Out of scope**: `ir.config_parameter` read/write wiring. |
| Company EDI fields | `21-30` | none | **Out of scope**: storage. |
| `_l10n_pk_edi_is_test_mode` | `50-52` | `pkIsTestMode` | **Ported**: the value is passed in, defaulting to production. |
| `_get_l10n_pk_edi_auth_token` | `54-56` | `pkAuthToken` | **Ported**. |
| `_l10n_pk_edi_get_available_scenarios` | `63-64` | none | **Out of scope**: the `SCENARIOS` fixtures and the sandbox HTTP flow. |
| `_l10n_pk_edi_check_vat_registered` | `66-80` | `checkVatRegistration` | **Ported** response mapping (error message or registered flag); the IAP call is out of scope. |
| `l10n_pk_edi_run_test_scenarios` | `82-113` | `missingPkScenarioFields`, `pkScenariosWhitelisted` | **Gap**: the required-field check and the whitelist bookkeeping are ported; running each scenario over HTTP is not. |
| `_l10n_pk_edi_prepare_scenario_payload` | `115-125` | `preparePkScenarioPayload` | **Ported**: seller number stripped, buyer number replaced only for a Registered scenario. |
| `_l10n_pk_edi_run_single_test_scenario` | `127-171` | none | **Out of scope**: HTTP validate/post flow. |
| `_group_by_error_code` | `173-197` | `pkCompanyError` | **Ported**: number, complete address, token of the active mode. |
| `_l10n_pk_edi_export_check` | `199-218` | `pkCompanyExportCheck` | **Ported**; the missing-token alert targets settings with module `account`. |

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| FBR fields | `8-17` | `PK_FBR_CUSTOMER_STATUSES` | **Out of scope**: storage; the selection is kept as data. |
| `_compute_l10n_pk_edi_enable` | `19-26` | `pkPartnerEdiEnabled` | **Ported**: the partner company when set, the current company otherwise. |
| `_group_by_error_code` | `28-42` | `pkPartnerError` | **Ported**: address first, then unchecked FBR status with the display name. |
| `_l10n_pk_edi_export_check` | `44-61` | `pkPartnerExportCheck` | **Ported** grouping and message; action record is a descriptor. |
| `_l10n_pk_edi_check_registration` | `63-76` | none | **Out of scope**: IAP call and parameters. |
| `button_check_fbr_customer_registration` | `78-94` | `checkFbrCustomerStatus`, `fbrCustomerStatusFromRegistrationType` | **Ported** decisions (no VAT/no response, error message, type mapping); the HTTP call and the write are the caller's. |

### `product.product`, `product.template`, `uom.uom`

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `product.product._group_by_error_code` | `models/product_product.py:11-28` | `pkProductError` | **Ported**: HS code and sale type required, then exactly 8 digits after removing dot and spaces. Only ASCII digits are accepted; Python's `isdigit` also accepts other Unicode digits. |
| `product.product._l10n_pk_edi_export_check` | `models/product_product.py:30-45` | `pkProductExportCheck` | **Ported** grouping and message; action record is a descriptor. |
| `product.template` EDI fields | `models/product_template.py:10-18` | none | **Out of scope**: storage and the related field. |
| `uom.uom.l10n_pk_edi_uom_code` | `models/uom_uom.py:7-44` | `PK_FBR_UOM_CODES` | **Ported** as data; `fbrUomLabel` applies the '88'/'Others' lookup. |
| `uom.uom._group_by_error_code` | `models/uom_uom.py:50-59` | `pkUomError` | **Ported**. |
| `uom.uom._l10n_pk_edi_export_check` | `models/uom_uom.py:61-81` | `pkUomExportCheck` | **Ported** grouping and message; action record is a descriptor. |

### `account.debit.note` (`wizard/account_debit_note.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_default_values` | `7-12` | `pkDebitNoteValues` | **Ported** decision (PK and a reason sets the refund reason); the wizard and its write are out of scope. |

### Data and other files

| Odoo 20 file | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SALE_TYPE` | `data/l10n_pk_edi_data.py:1-28` | `PK_SALE_TYPES` | **Ported** as data. |
| `SN001`-`SN028`, `SCENARIOS` | `data/l10n_pk_edi_data.py:30-867` | none | **Out of scope**: sandbox fixtures only used by the HTTP scenario runner. Individual expected values are transcribed into the tests. |
| `data/*.xml`, `uom.uom.csv`, `neutralize.sql`, `demo/` | data files | none | **Out of scope**: ORM loading and demo data. |
| `views/`, `security/`, `static/`, `res_config_settings.py` | views and settings | none | **Out of scope**: UI, access rules, assets and settings fields. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-pk-edi/tests/`:

- `line-payload.test.ts`: the SN001, SN002, SN008 and SN027 line shapes; 3rd
  Schedule rate and retail price (including quantity scaling and a discounted
  sale); fixed rate override; multi-rate join; UoM fallback; withheld-tax
  absolute value; currency and quantity rounding; description newline and
  code-point truncation; the display-type filter.
- `invoice-payload.test.ts`: the envelope fields, buyer placeholder and
  registration labels, absolute total, `str(False)` date, Karachi clock
  (frozen UTC vectors), scenario id only in test mode, debit-note reference,
  reason and sandbox suffix.
- `tax.test.ts`: tax-group precedence, per-group aggregation, the values
  defaults, and pkg-tax-computed 18%, multi-rate, further and withholding taxes
  plus a tax-included 3rd Schedule line.
- `response.test.ts`: every parse branch, Python truthiness of empty dicts,
  the fault/message fallbacks, `Line None`, message escaping, outcome,
  IAP error mapping and the send error payload.
- `decisions.test.ts`, `format.test.ts`, `validation.test.ts`,
  `export-check.test.ts`, `partner.test.ts`, `sro-scenario.test.ts`: the
  decisions above, the selection fallbacks, `json_float_round`, every validation
  message, alert grouping/merging, partner registration mapping and the SRO and
  scenario checks.

Unknown or not implemented:

- ORM fields, computes, constraints, stored values, access rules, views,
  settings, translations, the invoice report, the FBR QR code and its logo.
- The IAP/HTTP transport (`jsonrpc`, endpoints, timeout, commit), the send flow
  and the sandbox scenario runner with its fixtures.
- Action records: alerts carry record ids and a `records` or `settings`
  descriptor instead of `_get_records_action()`.
- Tax computation parity rests on `@odoo/pkg-tax`, whose own ledger records its
  gaps; this package only pins representative PK vectors.
- Python float formatting beyond the tested vectors (for example very large
  numbers or exponent notation in `_rate_tag`), and non-ASCII HS-code digits.

Evidence: `odoo-old/addons/l10n_pk_edi/` (models, data and tests at commit
`67611077d3ee`), `odoo-old/odoo/tools/float_utils.py`,
`packages/addon-l10n-pk-edi/lib/` and `packages/addon-l10n-pk-edi/tests/`.
