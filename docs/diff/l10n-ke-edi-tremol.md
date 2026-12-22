# Kenya Tremol EDI localization behavior

`packages/addon-l10n-ke-edi-tremol` ports the pure part of Odoo 20's
`l10n_ke_edi_tremol` (pinned source `odoo-old @ 67611077d3ee`). The addon
depends on `l10n_ke` for the Kenyan chart, taxes and KRA item codes; this
package does not port that chart data. The public entry point is
`packages/addon-l10n-ke-edi-tremol/index.ts`; everything in `lib/` is private.

What is ported: the Tremol device command serialisers (open receipt, sale
lines, close receipt, read datetime), the invoice configuration checks, the
Send & Print warning/alert/proforma decisions, the "Send to fiscal device"
client-action descriptor, the device reply parsing, the discount
redistribution, and the proxy-address and commercial-field defaults. What is
not: ORM models and fields, compute/store wiring, recordsets, views, the
invoice report, the JavaScript proxy dialog and assets, translations, access
rights and the actual device RPC.

Tax details are inputs. Odoo reads them from
`_prepare_invoice_aggregated_taxes()` (`account/models/account_move.py:5154-5254`),
which is not ported here; `addon-account` exposes the pkg-tax seam instead.
The caller supplies, per line, the same `tax_details` values Odoo's aggregator
returns, and per move the currency rate.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior in
`packages/addon-l10n-ke-edi-tremol/tests/`.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `L10N_KE_WIRE_TAX_RATE` | `models/account_move.py:13-26` | `L10N_KE_WIRE_TAX_RATE`, `wireTaxRate` | **Ported, verified** for all five stored values, an unknown value and unset (default `'A'`). |
| `_compute_l10n_ke_cu_show_send_button` | `models/account_move.py:38-47` | `showKeSendButton` | **Ported, verified** for the true case (invoice and credit note) and each of the five false conditions. |
| `_l10n_ke_fmt` | `models/account_move.py:53-63` | `l10nKeFmt`, `stripKeChars` | **Ported, verified** for stripping, left-justify, truncation, `ljust=False`, falsy values and numbers. Length is counted in bytes. |
| `_l10n_ke_validate_move` | `models/account_move.py:69-109` | `validateKeMove` | **Ported, verified** for every message: country, KES currency, posted state, document type, already-sent details, credit-note reference, exactly one VAT tax, and the 0%/exempt item-code check. Returns the error list instead of raising `UserError`. |
| `_l10n_ke_fiscal_device_details_filled` | `models/account_move.py:111-122` | `isKeFiscalDeviceDetailsFilled` | **Ported, verified** for all four values, each missing value, a non-KE move and an OSCU company. |
| `_l10n_ke_cu_open_invoice_message` | `models/account_move.py:128-155` | `serializeOpenInvoice` | **Ported, verified** against `test_export_simple_invoice` (invoice and credit-note header) and for a non-Kenyan commercial partner. |
| `_l10n_ke_cu_lines_messages` | `models/account_move.py:157-242` | `serializeLineMessages`, `distributeDiscounts` | **Ported, verified** against `test_export_simple_invoice`, `test_export_global_discount_invoice`, its double-negative copy, `test_export_multi_tax_line_invoice` and `test_export_wire_tax_rate_remap`; also zero-quantity, zero-total and 100%-discounted lines. |
| currency rate inline block | `models/account_move.py:180-187` | `keCurrencyRate` | **Ported, verified** for company currency, refund from the reversed entry and the move ratio; a zero total throws instead of `ZeroDivisionError`. |
| discount redistribution inline block | `models/account_move.py:170-205` | `distributeDiscounts` | **Ported, verified** through the global-discount vectors (existing 10% discount plus a -10 line becomes -20%). |
| `_l10n_ke_get_cu_messages` | `models/account_move.py:244-256` | `serializeCuMessages` | **Ported, verified** by composing the simple-invoice vector: open, sale line, close receipt (0x38), read datetime (0x68). |
| `l10n_ke_action_cu_post` | `models/account_move.py:262-291` | `keCuPostAction`, `KeCuPostError`, `pythonJsonDumpsStrings` | **Ported, verified** for the OSCU refusal, the concatenated validation error and the action descriptor with Python `json.dumps` formatting. The action record itself is not built. |
| `l10n_ke_cu_responses` | `models/account_move.py:293-308` | `parseKeCuResponses` | **Ported, verified** for the field extraction, numeric/string move ids, one-digit date parts and malformed replies. Returns the field values instead of writing them on the move; malformed input raises `KeCuResponseError` instead of `IndexError`/`ValueError`. |
| `_get_l10n_ke_edi_tremol_warning_moves` | `models/account_move_send.py:7-9` | `keSendWarningMoves` | **Ported, verified** for warning, filled, foreign and OSCU moves. |
| `_get_l10n_ke_edi_tremol_warning_message` | `models/account_move_send.py:11-16` | `keSendWarningMessage` | **Ported, verified** for one and two moves. |
| `_get_alerts` KE extension | `models/account_move_send.py:22-31` | `keSendAlert` | **Ported, verified** for the alert descriptor and no alert. `_get_records_action` is ORM: only the action name (`Check Invoice(s)`) is represented. |
| `_hook_invoice_document_before_pdf_report_render` KE extension | `models/account_move_send.py:37-45` | `keInvoiceRenderError` | **Ported, verified** for the proforma error, and no error for filled, foreign and OSCU moves. |
| `action_send_and_print` guard | `wizard/account_move_send_wizard.py:8-14` | `keSendAndPrintBlockMessage` | **Ported, verified** for blocked without fallback, allowed with fallback and a filled move. |
| `res.partner._commercial_fields` | `models/res_partner.py:15-16` | `keCommercialFields` | **Ported, verified** that the exemption number is appended. |
| `res.company.l10n_ke_cu_proxy_address` default | `models/res_company.py:10-14` | `KE_DEFAULT_CU_PROXY_ADDRESS` | **Ported** constant (`http://localhost:8069`); the field itself is not created. |
| neutralize connection | `data/neutralize.sql:1-3` | `KE_NEUTRALIZED_CU_PROXY_ADDRESS` | **Ported** constant (empty string); the SQL run is not ported. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-ke-edi-tremol/tests/`: the
five Odoo export vectors above (transcribed expected byte strings), the wire
tax-rate remap, the validation messages, the Send & Print decisions, the reply
parsing and the Python float formatting the serialisers depend on.

Gaps and unknowns:

- ORM fields (`l10n_ke_cu_*`, `l10n_ke_exemption_number`, the proxy address),
  compute/store wiring, recordsets, access rules, views, the invoice report,
  the JavaScript proxy dialog and assets, translations, and the RPC calls to
  the fiscal device.
- `_prepare_invoice_aggregated_taxes` and the tax engine: per-line tax details
  and the currency rate are caller inputs (see above).
- `_get_records_action`: the alert returns the action text and name, not the
  `ir.actions.act_window` record.
- Multi-company batches: Odoo reads `self.company_id` (a singleton in normal
  use); the rewrite takes one `oscuActive` flag for the batch.
- `line.tax_ids[0]` on a line without taxes: Odoo raises `IndexError` while
  serialising; the rewrite models the item code as null. Validation rejects
  such a line before serialisation in the normal flow.
- Python float edge cases: `pythonFloatStr` follows CPython's repr thresholds;
  `pythonRound` rounds the exact binary value half to even; `formatPythonFixed`
  uses `toFixed`, which can differ from Python only on an exact decimal tie.
- `strptime` accepts one- or two-digit day, month, hour and minute here; other
  leniencies of the C parser are not modelled.
- Chart template defaults, accounts, tax groups, tax report structure and
  fiscal positions are `l10n_ke` data, not this addon; they are out of scope
  for this package. The addon has no tax-id/PIN checksum validation: its
  configuration checks are the `validateKeMove` rules above.

Evidence: `odoo-old/addons/l10n_ke_edi_tremol/models/account_move.py`,
`models/account_move_send.py`, `models/res_company.py`,
`models/res_partner.py`, `wizard/account_move_send_wizard.py`,
`data/neutralize.sql`, `tests/test_move_export.py`,
`tests/test_account_move_send.py`, and the tests under
`packages/addon-l10n-ke-edi-tremol/tests/`.
