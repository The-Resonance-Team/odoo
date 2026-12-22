# India E-waybill through IRN behavior

`packages/addon-l10n-in-ewaybill-irn` ports the pure part of Odoo 20's
`l10n_in_ewaybill_irn` addon. The public entry point is
`packages/addon-l10n-in-ewaybill-irn/index.ts`; the implementation modules
under `lib/` are private. The payload builders take plain values (a flattened
partner, transportation strings, the stored E-invoice IRN) and return the JSON
objects Odoo sends to the government API. Recordsets, ORM fields, HTTP calls,
attachments, locks, commits and translations are not ported, so no database,
endpoint or portal behavior is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against the Odoo method's behavior; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_is_process_through_irn` | `l10n_in_ewaybill_irn/models/l10n_in_ewaybill.py:15-24` | `isProcessThroughIrn` | **Ported, verified** for a sent customer invoice (true), a customer refund, a move with a debit origin, an unsent or status-less move and an empty move (false). |
| `_prepare_ewaybill_transportation_json_payload` (IRN branch) | `.../l10n_in_ewaybill.py:26-38` | `prepareIrnTransportationPayload` | **Ported, verified** for the IRN key names, the `%d/%m/%Y` document date and the falsy-value filter. The `super()` direct branch belongs to `addon-l10n-in-ewaybill` and is out of scope. |
| `_ewaybill_generate_irn_json` | `.../l10n_in_ewaybill.py:41-54` | `buildIrnEwaybillPayload` | **Ported, verified** against all four payload vectors of `tests/test_ewaybill_irn.py`: base transport, ExpShipDtls for overseas (Nm removed), DispDtls when bill-from and ship-from differ, and an unregistered transporter. |
| `_get_ewaybill_request_json` | `.../l10n_in_ewaybill.py:56-59` | `ewaybillRequestJson` | **Ported** for the IRN/direct dispatch decision; the direct payload builder is the sibling addon's and is out of scope. |
| `action_generate_ewaybill` | `.../l10n_in_ewaybill.py:61-67` | - | **Out of scope**: recordset filtering, the `_check_configuration` ORM checks, the `UserError` join and the `super()` call to the direct flow. |
| `action_reset_to_pending` | `.../l10n_in_ewaybill.py:69-72` | - | **Out of scope**: an ORM action that resets `is_sent_through_irn` after the parent action. |
| `_generate_ewaybill_by_irn` | `.../l10n_in_ewaybill.py:74-100` | `irnEwaybillResponseValues`, `zeroDistanceAlert`, `splitOdooWarnings` | **Ported in part**: the success values (EwbNo name, generated state, IRN flag, EwbDt/EwbValidTill dates, zero-distance correction) and the odoo_warning split. Retry logging, locking, attachment creation/posting, `_write_successfully_response`, the commit and `_handle_error` are out of scope. |
| `_get_edi_irn_number` | `.../l10n_in_ewaybill.py:102-112` | `getEdiIrnNumber` | **Ported, verified** for a stored IRN and for the empty-response `EWayBillError` (`waiting`, "waiting for IRN generation to create E-waybill"). A non-empty response without `Irn` is a Python KeyError; the port throws `Error('Irn')`. Returning an explicit null `Irn` is preserved. |
| `_ewaybill_generate_by_irn` | `.../l10n_in_ewaybill.py:114-152` | `classifyEwaybillByIrnResponse`, `missingIrnTokenError`, `EWayBillError` | **Ported in part**: the missing-token error, the no-credit warning, the 4002/4026 retry to `get_ewaybill_by_irn` with the stored IRN and its "already generated" warning, and the raise decision. The token lookup and the two HTTP calls are out of scope; the caller performs them. |

## Dependency helpers ported because the IRN path needs them

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_l10n_in_edi_partner_details` | `l10n_in_edi/models/account_move.py:438-494` | `getPartnerDetails` | **Ported, verified** for the default options, `set_vat`/`set_phone_and_email` off, POS, overseas inside/outside India and no country, zip digit extraction, street2 length, email and phone formats. |
| `_l10n_in_extract_digits` | `l10n_in/models/account_invoice.py:558-563` | `extractDigits` | **Ported, verified** for digit runs and empty values. Python's Unicode `\d` versus the ASCII JS `\d` is a gap (below). |
| `_convert_str_datetime_to_date` | `l10n_in_ewaybill/models/l10n_in_ewaybill.py:570-586` | `convertStrDatetimeToDate` | **Ported, verified** for the three documented formats, empty input and unparseable input. Returns a UTC midnight Date (Odoo truncates to a Date field). |
| `_l10n_in_ewaybill_handle_zero_distance_alert_if_present` | `.../l10n_in_ewaybill.py:448-456` | `zeroDistanceAlert` | **Ported, verified** for a corrected zero distance, a non-zero distance, a zero alert distance and no alert. |
| `_handle_internal_warning_if_present` | `.../l10n_in_ewaybill.py:458-467` | `splitOdooWarnings` | **Ported in part**: the posted/error split of `odoo_warning`. Odoo pops the key and posts the messages; the port returns the split without mutating the response. |
| `_get_default_help_message` | `.../l10n_in_ewaybill.py:310-318` | `defaultHelpMessage` | **Ported**: the English source string (translations are not ported). |
| `_l10n_in_edi_get_iap_buy_credits_message` | `l10n_in/models/account_invoice.py:595-603` | `iapBuyCreditsMessage` | **Ported**: the markup with a caller-supplied credits URL (the IAP URL comes from the environment). |
| `EWayBillError` | `l10n_in_ewaybill/tools/ewaybill_api.py:16-40` | `EWayBillError` | **Ported in part**: missing-message filling, default `odoo_warning`, `error_codes` and the `<br/>`-joined message. The `ERROR_CODES` table is the sibling addon's data and is passed in as an optional map (see gaps). |

## Verified versus unknown

Verified by `packages/addon-l10n-in-ewaybill-irn/tests/`: the four IRN JSON
vectors transcribed from `tests/test_ewaybill_irn.py`; the process-through-IRN
predicate for every Odoo branch; transportation filtering and date formatting;
partner details for every option; the EDI IRN lookup and its waiting error; the
4002/4026/no-credit raise decisions; the date, zero-distance and warning
splits.

Unknown or not implemented:

- `ERROR_CODES`: without the sibling's table, a code without a message gets
  the generic "We don't know the error message..." text. `EWayBillError`
  accepts a code-to-message map for callers that have it.
- Python `\d` matches non-ASCII decimal digits; JS `\d` does not, so a zip
  or phone with such digits extracts differently.
- `Pin` uses `Number.parseInt`: a zip with more than 15 significant digits
  loses precision (Python's int is arbitrary precision).
- A missing `EwbDt` is a KeyError in Odoo and a null date here; an invalid
  calendar date is a ValueError in Odoo and null here.
- The `$` anchor nuance of Python `re.match` (a trailing newline) is handled
  for the anchored patterns, but no other regex dialect differences are
  claimed.
- ORM recordsets, company/credentials, HTTP transport, IAP, attachments,
  message posting, locking, retries and commits, plus the views and the
  report template (their `invisible`/`required` expressions and IRN print).

Evidence: `odoo-old/addons/l10n_in_ewaybill_irn` (models, tests, views,
report), `odoo-old/addons/l10n_in_ewaybill/models/l10n_in_ewaybill.py`,
`odoo-old/addons/l10n_in_ewaybill/tools/ewaybill_api.py`,
`odoo-old/addons/l10n_in_edi/models/account_move.py`,
`odoo-old/addons/l10n_in/models/account_invoice.py` at commit
67611077d3ee, and the tests under
`packages/addon-l10n-in-ewaybill-irn/tests/`.
