# Vietnam delivery e-invoicing (l10n_vn_edi_viettel_stock)

`packages/addon-l10n-vn-edi-viettel-stock` ports the pure behavior of Odoo
20's `l10n_vn_edi_viettel_stock` (pinned at `67611077d3ee`), the stock bridge
that sends internal transfer notes to Viettel SInvoice on top of
`l10n_vn_edi_viettel`. The public entry point is
`packages/addon-l10n-vn-edi-viettel-stock/index.ts`; the modules under
`lib/` stay private.

The addon is mostly ORM plumbing: fields on `stock.picking`, `stock.move`,
`stock.warehouse`, `res.company` and two transient wizards, views and a
server action. What is left once the ORM is removed is a set of decisions:
when the Send button shows, which SInvoice symbol a picking uses, which JSON
document is sent, what validation blocks it, and what state is stored after
the response. Those are ported; the fields, recordsets, HTTP session,
attachments, views, security and translations are not. The parent addon
(`l10n_vn_edi_viettel`) is not part of this package, so the SInvoice service
calls it owns are described by their Odoo source and passed in as values.

Status is per method, not general parity. **Ported** means the rewrite decides
what the Odoo method decides; **Gap** means a known difference; **Out of
scope** means the ORM, HTTP, storage or UI part is not ported. "Verified"
means the listed cases are checked in
`packages/addon-l10n-vn-edi-viettel-stock/tests/`.

## Method mapping

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `StockPicking` EDI and file fields | `models/stock_picking.py:15-75` | - | **Out of scope**: storage and view flags. |
| `_compute_l10n_vn_edi_show_send_button` | `models/stock_picking.py:77-106` | `showSendButton` | **Ported, verified**: inter-warehouse transfer, incoming receipt, transit destination, sent, draft/cancel, disabled company setting, same-warehouse transfer and subcontractor transfer with and without the subcontracting module. |
| `_compute_l10n_vn_edi_symbol_id` | `models/stock_picking.py:108-118` | `computePickingSymbol` | **Ported, verified**: warehouse symbol wins, company default is the fallback, no symbol stays empty and a non-VN company gets none. |
| `action_l10n_vn_send_to_sinvoice` (default values, field lines, action) | `models/stock_picking.py:120-171` | `transferNoteDefaults`, `templateFieldLines`, `sendToSinvoiceAction` | **Ported, verified** for the well-known tag defaults (`economicContractNo`, `exportAt`, `importAt`), the wizard line values and the window action. The access token, custom-field API call and wizard creation are out of scope. |
| `_l10n_vn_edi_check_configuration` | `models/stock_picking.py:177-192` | `checkConfiguration` | **Ported, verified**: missing credentials, VAT, symbol, template code and company street/country, the cumulative symbol checks and the exact messages. Credential lookup on parent companies and `has_vat` stay in the caller. |
| `_l10n_vn_edi_generate_transfer_note_json` | `models/stock_picking.py:194-206` | `generateTransferNoteJson` | **Ported, verified**: all blocks in Odoo key order. `Datetime.now()` and `uuid.uuid4()` are passed in by the caller. |
| `_l10n_vn_edi_add_general_info` | `models/stock_picking.py:208-219` | part of `generateTransferNoteJson` | **Ported, verified**: template/series/date/transaction id, VND fallback, `adjustmentType '1'`, payment and invoice-right flags. |
| `_l10n_vn_edi_add_buyer_info` | `models/stock_picking.py:221-237` | part of `generateTransferNoteJson` | **Ported, verified**: partner and commercial-partner values, phone formatting, city/state fallback, `buyerNotGetInvoice` without partner. `_display_address` is passed in already formatted. |
| `_l10n_vn_edi_add_seller_info` | `models/stock_picking.py:239-252` | part of `generateTransferNoteJson` | **Ported, verified**: company name, raw vat, address, phone, email, district and country. |
| `_l10n_vn_edi_add_item_info` | `models/stock_picking.py:254-272` | part of `generateTransferNoteJson` | **Ported, verified**: demand for a draft picking, quantity otherwise, zero-quantity skip, currency rounding, `taxPercentage -2`, zero tax, unit-name and item-code fallbacks. |
| `_l10n_vn_edi_add_tax_breakdowns` | `models/stock_picking.py:274-284` | part of `generateTransferNoteJson` | **Ported, verified**: one `-2` breakdown summing the item totals, both amounts positive. |
| `_l10n_vn_edi_add_payment_information` | `models/stock_picking.py:286-293` | part of `generateTransferNoteJson` | **Ported, verified**: always `TM/CK`. |
| `_l10n_vn_edi_add_metadata` | `models/stock_picking.py:295-308` | part of `generateTransferNoteJson` | **Ported, verified**: valued or required fields only, `''` for an empty required value. |
| `_l10n_vn_edi_send_transfer_note` | `models/stock_picking.py:310-342` | `planTransferNoteSend`, `transferNoteErrorMessage`, `sentTransferNoteValues` | **Ported** decisions: reuse a looked-up invoice or create with the JSON transaction id, the `BAD_REQUEST_STRING_VALUE_INFO_UPDATE_REQUIRED` remap and the stored values. The lock, token, HTTP session, commit and write are out of scope. **Gap**: Odoo raises `IndexError` on an empty `result` list, the port treats it as no result. |
| `l10n_vn_edi_fetch_files` | `models/stock_picking.py:344-350` | `publicFetchFilesError` | **Ported** the `UserError` text; raising is out of scope. |
| `_l10n_vn_edi_fetch_files` | `models/stock_picking.py:352-416` | `fetchFilesGuard`, `accessTokenFetchError`, `xmlFileFromZipResponse`, `pdfFileFromResponse`, `planFetchedAttachments`, `transferNoteFileErrorBody` | **Ported** the guard, the token-error report, the ZIP/PDF decisions and the attachment/error plan. The token, HTTP, ZIP/XML extraction (parent addon), attachment creation and chatter post are out of scope. |
| `StockMove` EDI fields | `models/stock_move.py:9-18` | - | **Out of scope**: storage. |
| `_compute_l10n_vn_edi_unit_price` | `models/stock_move.py:20-24` | `computeUnitPrice` | **Ported, verified**: a falsy price takes the product sales price, a manual value is kept, no product means 0. |
| `_compute_l10n_vn_edi_total_price` | `models/stock_move.py:26-30` | `computeTotalPrice` | **Ported, verified**: demand for a draft move, quantity otherwise, multiplied without rounding. |
| `StockWarehouse.l10n_vn_edi_sinvoice_symbol_id` and country code | `models/stock_warehouse.py:9-16` | - | **Out of scope**: storage and the related field; the symbol itself is resolved by `computePickingSymbol`. |
| `ResCompany` settings fields | `models/res_company.py:6-16` | - | **Out of scope**: storage; the values are inputs of the ported decisions. |
| `ResConfigSettings` fields | `models/res_config_settings.py:6-17` | - | **Out of scope**: storage. |
| Wizard fields (`send_wizard`, `template_field_line`) | `wizard/l10n_vn_edi_send_wizard.py:9-18`, `wizard/l10n_vn_edi_template_field_line.py:6-36` | line values through `templateFieldLines` | **Out of scope**: storage; the field defaults are ported as line values. |
| `action_send` | `wizard/l10n_vn_edi_send_wizard.py:20-58` | `requiredTemplateFieldsError`, `sinvoiceJsonFileName` | **Ported, verified** the required-field message and the attachment name. The attachment, JSON serialization, send, fetch and chatter post are out of scope. |
| `SInvoiceService.format_date` / `format_phone_number` (called by this addon) | `l10n_vn_edi_viettel/models/sinvoice_service.py:305-317` | `formatDate`, `formatPhoneNumber` | **Ported, verified**: epoch milliseconds and digit-only phones with `+` as `00`. |
| Views, server action, security, i18n | `views/`, `wizard/wizard_send_views.xml`, `security/`, `i18n/` | - | **Out of scope**: UI, access rules and translations. |
