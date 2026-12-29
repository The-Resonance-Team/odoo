# Point of Sale UBL

## Scope

Odoo 20 `pos_edi_ubl` (pinned ref `67611077d3ee`, `addons/pos_edi_ubl/`) is a
small bridge addon that exports a Point of Sale order as a UBL 2.1 document by
inheriting `account.edi.xml.ubl_21` (from `account_edi_ubl_cii`). It sets POS
order config values, builds the header/party/monetary/line nodes and serializes
the document with `dict_to_xml`/lxml.

The rewrite adds `packages/addon-pos-edi-ubl`: one root entry point,
`packages/addon-pos-edi-ubl/index.ts`, with `lib/` private. Tests import only
that root file. The package depends on `@odoo/addon-account-edi-ubl-cii` and
`@odoo/addon-point-of-sale` and sits in addon tier 5 (above
`addon-account-edi-ubl-cii`, tier 4). The ORM/XML runtime is not ported.

"Ported" means the pure decision is in `addon-pos-edi-ubl` and unit-tested; it
does not mean the ORM model, XML rendering, tax computation or view wiring is
ported.

## Method mapping

### `pos.edi.xml.ubl_21` (`models/pos_edi_ubl_21.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_export_pos_order` | `10-21` | none | **Out of scope**: builds the document node then serializes it with `dict_to_xml`/lxml and returns UTF-8 bytes plus constraint errors. XML rendering and the Odoo env/template/nsmap resolution are runtime-coupled. |
| `_get_pos_order_node` | `23-41` | none | **Out of scope**: orchestration over the delegated `_add_*` builders and party/tax/monetary/line node helpers. The individual POS-specific decisions it contains are ported below. |
| `_add_pos_order_config_vals` | `43-67` | `getPosOrderDocumentType`, `POS_ORDER_USE_COMPANY_CURRENCY`, `POS_ORDER_FIXED_TAXES_AS_ALLOWANCE_CHARGES` | **Ported** for the pure decisions: document type is `invoice` when `amount_total >= 0` else `credit_note`; `use_company_currency` is false; `fixed_taxes_as_allowance_charges` is true. **Gap**: the full vals assembly (company/journal/name/supplier/customer/currency ids, partner lang context) is ORM-coupled and not ported. `tests/pos-edi-ubl.test.ts`. |
| `_add_pos_order_base_lines_vals` | `69-77` | none | **Out of scope**: prepares base lines via `pos_order.lines._prepare_base_lines_for_taxes_computation()` then adds/rounds tax details through `env['account.tax']`. Runtime tax-engine/ORM wiring. |
| `_add_pos_order_currency_vals` | `79-80` | none | **Out of scope**: delegates to `_add_document_currency_vals` (account_edi_ubl_cii). |
| `_add_pos_order_tax_grouping_function_vals` | `82-83` | none | **Out of scope**: delegates to `_add_document_tax_grouping_function_vals`. |
| `_add_pos_order_monetary_totals_vals` | `85-86` | none | **Out of scope**: delegates to `_add_document_monetary_total_vals`. |
| `_add_pos_order_header_nodes` | `88-101` | `buildPosOrderHeaderNodes`, `POS_EDI_UBL_VERSION`, `POS_INVOICE_TYPE_CODE` | **Ported**: UBLVersionID `2.0`, ID/name, IssueDate, InvoiceTypeCode `380` only for invoices (credit notes keep the key with value `None`), Note, DocumentCurrencyCode and OrderReference/ID. `tests/pos-edi-ubl.test.ts`. |
| `_add_pos_order_accounting_supplier_party_nodes` | `103-106` | none | **Out of scope**: delegates to `_get_party_node` with supplier/role; party/address rendering is ORM-coupled (account_edi_ubl_cii). |
| `_add_pos_order_accounting_customer_party_nodes` | `108-111` | none | **Out of scope**: delegates to `_get_party_node` with customer/role. |
| `_add_pos_order_payment_means_nodes` | `113-114` | none | **Ported by omission (verified by source)**: the method is an intentional no-op (`pass`), so no POS payment-means nodes are emitted. No runtime behavior beyond that is claimed. |
| `_add_pos_order_allowance_charge_nodes` | `116-117` | none | **Out of scope**: delegates to `_add_document_allowance_charge_nodes`. |
| `_add_pos_order_tax_total_nodes` | `119-120` | none | **Out of scope**: delegates to `_add_document_tax_total_nodes`. |
| `_add_pos_order_monetary_total_nodes` | `122-136` | `buildPosOrderMonetaryTotalPatch` | **Ported**: after the delegated monetary total, PrepaidAmount is `tax_exclusive_amount{currency_suffix} - amount_paid` (Odoo names the local `total_included`) and PayableAmount is `amount_paid`, both formatted with `format_float` at the document currency precision and carrying `currencyID`. **Gap**: the monetary-total tag selection and the surrounding document-node mutation are the caller's/runtime's. `tests/pos-edi-ubl.test.ts`. |
| `_add_pos_order_line_nodes` | `138-155` | none | **Out of scope**: iterates prepared base lines and skips allowance-charge lines via `_is_document_allowance_charge`; node assembly is runtime-coupled. |
| `_get_pos_order_line_node` | `157-171` | none | **Out of scope**: orchestration over delegated line node builders. |
| `_add_pos_order_line_vals` | `173-174` | none | **Out of scope**: delegates to `_add_document_line_vals`. |
| `_add_pos_order_line_id_nodes` | `176-177` | none | **Out of scope**: delegates to `_add_document_line_id_nodes`. |
| `_add_pos_order_line_note_nodes` | `179-180` | none | **Out of scope**: delegates to `_add_document_line_note_nodes`. |
| `_add_pos_order_line_amount_nodes` | `182-183` | none | **Out of scope**: delegates to `_add_document_line_amount_nodes`. |
| `_add_pos_order_line_period_nodes` | `185-186` | none | **Ported by omission (verified by source)**: intentional no-op (`pass`). |
| `_add_pos_order_line_allowance_charge_nodes` | `188-189` | none | **Out of scope**: delegates to `_add_document_line_allowance_charge_nodes`. |
| `_add_pos_order_line_tax_total_nodes` | `191-192` | none | **Out of scope**: delegates to `_add_document_line_tax_total_nodes`. |
| `_add_pos_order_line_item_nodes` | `194-202` | `getPosOrderLineItemNameDescription` | **Ported**: when the line name is present, newlines are replaced with spaces, Description is set to that value, and Name falls back to it when the existing item Name is empty. When the line name is missing/empty, the item is left untouched (function returns `null`). **Gap**: mutation of the delegated `cac:Item` node structure is the caller's. `tests/pos-edi-ubl.test.ts`. |
| `_add_pos_order_line_tax_category_nodes` | `204-205` | none | **Out of scope**: delegates to `_add_document_line_tax_category_nodes`. |
| `_add_pos_order_line_price_nodes` | `207-208` | none | **Out of scope**: delegates to `_add_document_line_price_nodes`. |
| `_export_pos_order_constraints` | `200-201` | `exportPosOrderConstraints` | **Ported**: returns an empty constraint dict. `tests/pos-edi-ubl.test.ts`. |

## Verified versus unknown

Verified by `packages/addon-pos-edi-ubl/tests/pos-edi-ubl.test.ts` (8 tests):
document type selection (positive/zero/negative total), config flag values, UBL
header node values for invoice and credit note (including the
InvoiceTypeCode-380 / null quirk and Note null), monetary total
PrepaidAmount/PayableAmount computation and formatting, line item name
normalization/fallback and the no-op empty-name case, and the empty constraints
result.

Unknown or not implemented:

- Whole-document XML export: `_export_pos_order` / `dict_to_xml` / lxml
  serialization, template/nsmap selection and constraint error collection are
  runtime-coupled and not ported.
- Base-line preparation and tax detail/rounding (`_add_pos_order_base_lines_vals`)
  depend on `account.tax` and the POS order line tax computation runtime.
- All delegated `account.edi.xml.ubl_21` builders (currency vals, tax grouping,
  monetary totals, allowance/charge, tax total, party/address nodes, line vals
  and line sub-nodes) are out of scope here; their pure counterparts live in
  `addon-account-edi-ubl-cii` where ported.
- Payment means are intentionally absent in Odoo (`pass`); no POS payment
  means mapping is implemented.
- ORM model registration, manifest auto-install wiring, and i18n are not ported.

Evidence: `odoo-old/addons/pos_edi_ubl/` (`__manifest__.py`,
`models/pos_edi_ubl_21.py`, pinned ref `67611077d3ee`) and the tests under
`packages/addon-pos-edi-ubl/tests/`.
