# India Point of Sale localization behavior

`packages/addon-l10n-in-pos` ports the pure, database-free behavior of Odoo
20's `l10n_in_pos` addon (and the `l10n_in` HSN helper its receipt calls).
The public entry point is `packages/addon-l10n-in-pos/index.ts`; every module
under `lib/` is private. Inputs are plain values (country codes, tax tag ids,
base lines, command values); ORM recordsets, searches, writes and QWeb
rendering stay with the caller. Each ported function cites the Odoo file and
line range it comes from.

## Scope

Ported: POS field lists, bill/UoM domains, HSN code propagation and the HSN
summary, GST registration decisions, the GSTR section merge for POS closing
and reversal entries, the UPI QR payload, and the receipt title/layout
decisions.

Not ported: XML data and views (`data/`, `views/`), assets and JavaScript
(`static/`), translations (`i18n/`), ORM field definitions, constraints,
searches and writes, and the base `point_of_sale`/`l10n_in` methods the addon
extends.

## Method mapping

Status is per method, not general parity. "Ported" means the listed behavior is
implemented and covered by this package's tests; "Gap" means a known part of
the method is missing; "Out of scope" means it is ORM, storage, UI or another
module's behavior.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.move.line._get_l10n_in_gstr_section` | `models/account_move_line.py:7-41` | `gstrSectionForLine`, `isPosClosingOrReversalLine`, `addPosGstrSections` | **Ported** for the POS extension: section priority (eco 9.5, GST tag, nil rated, exempt, non-GST, out of scope), the closing/reversal line filter and the union into the superclass map. The superclass classification is `l10n_in`'s and is out of scope. |
| `account.move._compute_l10n_in_state_id` | `models/account_move.py:9-14` | `needsL10nInState`, `l10nInStateForMove` | **Ported** for the added filter and the company-state assignment. The superclass compute is out of scope. |
| `account.tax._load_pos_data_fields` | `models/account_tax.py:8-11` | `accountTaxPosFields` | **Ported**: `l10n_in_gst_tax_type` is always appended. |
| `pos.bill._load_pos_data_domain` | `models/pos_bill.py:9-15` | `posBillDomain` | **Ported**: in India the base domain is restricted to values between 1 and 2000. `Domain.AND` is represented as the flat list domain (implicit `&`). |
| `pos.config._is_quantities_set` | `models/pos_config.py:7-8` | `posConfigQuantitiesSet` | **Ported**: any GST registration type makes it true. |
| `pos.order.line._compute_l10n_in_hsn_code` | `models/pos_order_line.py:13-18` | `hsnCodeForLine` | **Ported**: the product HSN for Indian fiscal-country lines, False otherwise. |
| `pos.order.line._load_pos_data_fields` | `models/pos_order_line.py:21-25` | `posOrderLinePosFields` | **Ported**. |
| `pos.order.line._prepare_base_lines_for_taxes_computation` | `models/pos_order_line.py:27-34` | `prepareBaseLinesWithHsn` | **Ported**: with a GST registration type each base line at an index gets that POS line's HSN code. |
| `pos.order._grouping_function` | `models/pos_order.py:7-13` | `groupingFunction` | **Ported**: HSN code and UoM id join the grouping key, with Odoo's `dict.get(key, '')` defaults. |
| `pos.order._prepare_account_move_line_data` | `models/pos_order.py:15-31` | `prepareAccountMoveLineData` | **Ported** for the `aggregate=False` branch (metadata POS line to move-line HSN/UoM). The aggregated branch is unchanged base behavior and is the caller's. |
| `pos.order._prepare_move_line_vals_from_base_line` | `models/pos_order.py:33-38` | `moveLineValsFromBaseLine` | **Ported**: HSN code and UoM id onto move-line values. Odoo dereferences the UoM record (`.id`); the port takes the id. |
| `pos.payment.method` fields and unique constraint | `models/pos_payment_method.py:11-22` | — | **Out of scope**: storage, schema and the ORM constraint. |
| `pos.payment.method._load_pos_data_fields` | `models/pos_payment_method.py:25-29` | `posPaymentMethodPosFields` | **Ported**. |
| `pos.payment.method._load_pos_data_read` | `models/pos_payment_method.py:32-38` | `posPaymentMethodRead` | **Ported**: bank QR methods get `_qr_payment_icon_urls` as `[icon id, urljoin(base, local_url)]` pairs. Icons are resolved by the caller. |
| `pos.payment.method.get_qr_code_value` | `models/pos_payment_method.py:40-46` | `upiQrCodeValue` | **Ported** for the UPI branch: the `upi://pay?pa=&am=&cu=` payload, the journal-else-company currency and the missing-UPI-id `UserError` message (returned, not raised). The base method is out of scope, so unhandled methods return `null`. |
| `pos.session.set_missing_hsn_codes_in_pos_orders` | `models/pos_session.py:7-28` | `missingHsnBaseDomain`, `missingHsnDomains` | **Ported** for the two search domains (lines with a product HSN, lines missing it). The searches and the HSN write are out of scope. |
| `pos.session._prepare_account_move_line_commands_for_reversal` | `models/pos_session.py:30-51` | `attachHsnToReversalCommands` | **Ported** for the matching: product display lines matched by account, product and tax set, then HSN/UoM copied into the command values. Building the commands is base behavior and is out of scope. |
| `pos.session._validate_session_accounting` | `models/pos_session.py:53-61` | `gstSessionTagPlan` | **Ported** for the session/move selection. `_get_l10n_in_tax_tag_ids` and `_set_l10n_in_gstr_section` are `l10n_in` behavior and are out of scope. |
| `product.product._search_l10n_in_hsn_missing_in_pos` | `models/product.py:9-34` | `missingHsnProductLineDomain`, `missingHsnProductSearchDomain` | **Ported** for the read-group domain and the final in/not-in domain, including `NotImplemented` (null) for other operators. The `_read_group` call is out of scope. |
| `product.product.l10n_in_get_hsn_code_action` | `models/product.py:36-70` | `MISSING_HSN_PRODUCT_ACTION_XMLID`, `missingHsnProductActionDomain` | **Gap**: only the xmlid and the action domain are ported. The runtime `ir.actions.act_window` creation, the dynamic view and the `ir.model.data` update are out of scope. |
| `product.template._load_pos_data_fields` | `models/product_template.py:10-14` | `productTemplatePosFields` | **Ported**. |
| `res.company._load_pos_data_fields` | `models/res_company.py:10-14` | `resCompanyPosFields` | **Ported**. |
| `res.partner.bank._get_available_qr_methods` | `models/res_partner_bank.py:10-14` | `availableQrMethods` | **Ported**: India appends `('upi', 'UPI', 10)`. The `_()` translation is not ported. |
| `res.partner.bank._get_qr_code_generation_params` | `models/res_partner_bank.py:16-20` | `qrCodeGenerationParams` | **Ported** as a decision: UPI is handled with no parameters (`None`), other methods are delegated. The parameters themselves are base behavior. |
| `pos.order.receipt.order_receipt_generate_data` | `receipt/pos_order_receipt.py:9-30` | `buildReceiptHsnData` | **Ported** for the data decisions: for India compute tax details, build the HSN summary, set `code_in` and format every tax amount. The currency formatter and QWeb data are supplied by the caller; the rest of the receipt data is out of scope. |
| Receipt template title/layout | `receipt/pos_order_receipt.xml:4-52` | `receiptTitle`, `showHsnSummary`, `hsnSummaryColumns`, `showLineHsn` | **Ported** decisions: title per refund/invoice, HSN table only for India with a GST column, optional IGST/CESS columns and line HSN display. HTML rendering is out of scope. |
| `account.tax._l10n_in_get_hsn_summary_table` (called by the receipt) | `l10n_in/models/account_tax.py:66-140`, mirror `l10n_in/static/src/helpers/hsn_summary.js` | `hsnSummaryTable` | **Ported** on top of `pkg-tax`'s `aggregateBaseLines`: grouping by HSN/UoM/rate, quantity and untaxed amount, GST/IGST/CESS amounts, flags and column count. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-in-pos/tests/`:

- HSN summary vectors transcribed from `l10n_in/tests/test_hsn_summary.py`
  (`_test_l10n_in_hsn_summary_1` to `_4`): GST 5/18 grouping, a second UoM,
  CESS (5% + 1.591 fixed), mixed HSN codes, no taxes, a missing HSN code and
  IGST flags.
- Receipt title and layout cases from `pos_order_receipt.xml`; the formatted
  receipt data from `pos_order_receipt.py`.
- GSTR section priority and the POS closing/reversal line filter from
  `account_move_line.py`.
- The missing-HSN domains from `pos_session.py` and `product.py`.
- The UPI payload, currency fallback and error message from
  `pos_payment_method.py`; the UPI QR method list and generation decision from
  `res_partner_bank.py`.
- `urljoin` examples from `odoo/tools/urls.py`.
- The grouping/metadata/HSN copies of `pos_order.py` and `pos_order_line.py`;
  the GST session and reversal matching of `pos_session.py`; the move state
  filter of `account_move.py`.

Unknown or not implemented:

- Every ORM field, compute/store wiring, constraint, search and write, and the
  `sudo()` accesses.
- The superclass methods these overrides extend (`point_of_sale`,
  `l10n_in`, `account`), including the base receipt data and rendering.
- QWeb templates, POS frontend assets, JavaScript and translations.
- Float formatting of the UPI amount for very large or very small values:
  `pythonFloatStr` matches Python's `str(float)` for plain decimal notation,
  not every exponent form.

Evidence: `odoo-old/addons/l10n_in_pos/` and
`odoo-old/addons/l10n_in/{models/account_tax.py,tests/test_hsn_summary.py,static/src/helpers/hsn_summary.js}`
at commit `67611077d3ee`, plus the tests under
`packages/addon-l10n-in-pos/tests/`.