# Snailmail Account

## Scope

Odoo 20 `snailmail_account` (Snail Mail - Account) adds postal sending to
account moves: it exposes the `snailmail` sending method, warns when a
snailmail-selected invoice partner has no valid address, and creates a
`snailmail.letter` when an invoice is sent by post. This slice adds the pure
behavior in `packages/addon-snailmail-account`: one root entry point,
`packages/addon-snailmail-account/index.ts`, with `lib/` private. Tests
import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-snailmail-account` sits in tier 4, above `addon-account` (tier 3),
matching the `snailmail_account` manifest dependencies (`account`,
`snailmail`). The package declares no workspace dependency: the port takes
plain values, so the tier order, not an import, represents the Odoo
dependency.

Out of scope: ORM model storage, `snailmail.letter` creation/printing and
address validation, report resolution, the send wizard/UI, views, data, i18n
and controllers beyond the portal label value.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/snailmail_account/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure decision is in `addon-snailmail-account` and
unit-tested; it does not mean the ORM wiring, wizard, letter service or
reporting is ported. Odoo's own tests are integration/ORM flows; the unit
tests derive from the source decisions.

## Method mapping

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `invoice_sending_method` selection_add | `9-11` | `SNAILMAIL_SENDING_METHOD`, `SNAILMAIL_SENDING_LABEL`, `getSnailmailSendingMethodSelection` | **Ported, verified**: the `('snailmail', 'by Post')` selection entry. The caller merges it into the base selection. Evidence: `tests/snailmail-account.test.ts`, 2 tests. |

### `account.move.send` (`models/account_move_send.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_alerts` | `12-29` | `buildInvalidAddressAlert` | **Ported, verified** for the snailmail invalid-address alert: moves with `snailmail` in `sending_methods` and an invalid partner address produce the `snailmail_account_partner_invalid_address` alert; one invalid move is `danger`, several are `warning`; the message lists move names and the action targets those moves (:17-28). Gap: `snailmail.letter._is_valid_address` is taken as a boolean input and `_get_records_action` / the merged alerts dict are the caller's. Evidence: `tests/snailmail-account.test.ts`, 5 tests. |
| `_prepare_snailmail_letter_values` | `34-42` | `prepareSnailmailLetterValues` | **Ported, verified**: the letter value mapping (`partner_id`, model `account.move`, `res_id`, `company_id`, `report_template`). The report id resolution is the caller's. Evidence: `tests/snailmail-account.test.ts`, 1 test. |
| `_is_applicable_to_move` | `47-52` | `isSnailmailApplicable` | **Ported, verified**: snailmail applicability is the partner address validity; non-snailmail methods return `null` so the caller delegates to `super()`. Evidence: `tests/snailmail-account.test.ts`, 2 tests. |
| `_hook_if_success` | `54-71` | `planSnailmailLetters` | **Ported, verified** for the send selection and payload: moves with snailmail sending and a valid address produce a letter plan whose `user_id` is the move author or the current user (:58-68), preserving input order. Gap: `snailmail.letter.create`, `_snailmail_print(immediate=False)` and the `super()` hook call are out of scope. Evidence: `tests/snailmail-account.test.ts`, 5 tests. |

### `account.move` (`models/account_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `unlink_snailmail_letters` | `9-14` | none | **Out of scope**: ORM search and unlink of `snailmail.letter` records on move deletion (storage/DML). |

### Portal (`controllers/portal.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_my_account_rendering_values` | `14-17` | `getPortalInvoiceSendingMethods` | **Ported, verified**: adds `snailmail -> "by Post"` to `invoice_sending_methods`. The caller merges it into the rendering values. Evidence: `tests/snailmail-account.test.ts`, 1 test. |

## Verified versus unknown

**Verified** by `packages/addon-snailmail-account/tests/` (16 tests in one
file): sending-method constants and portal/selection values, invalid-address
alert selection (snailmail-only, valid-address filter), level/message/action
text/names/ids for one and many invalid moves and input order, letter value
mapping, snailmail applicability and delegation, and snailmail letter planning
(author fallback, filtering, order, empty cases). Expected values are
transcribed from the Odoo source.

**Unknown**:

- The address-validity predicate `snailmail.letter._is_valid_address` (from
  the `snailmail` addon) is not ported; the port takes its result as input.
- The action record built by `_get_records_action` and the full merged
  `_get_alerts` result are not ported.
- `snailmail.letter` creation, `_snailmail_print(immediate=False)`, report
  template resolution, the send wizard flow and mail/invoice posting hooks.
- The ORM `ondelete` unlink of snailmail letters and any cascade behavior.
- Access rights, views, data, translations and the auto-install wiring.

## Intentional differences

- Odoo recordsets and `False` are plain readonly values and `null`.
- Alert and letter planning return decisions/data; the caller builds actions,
  creates letters and prints them.
- Non-snailmail applicability is represented as `null` ("delegate to super")
  instead of calling `super()`.
- Messages and labels are returned in English, untranslated.

## Gaps

- `snailmail.letter._is_valid_address` (partner address validity) belongs to
  the `snailmail` addon and is an input, not ported here.
- The ORM `unlink_snailmail_letters` hook (`account.move`) is storage/DML.
- `_get_records_action` / action dict construction and the `super()` alert
  merge remain in the caller.
- Letter creation, report rendering/attachment, and `_snailmail_print` are
  out of scope.
- No `addon-snailmail` package exists in this repo; only the
  `snailmail_account` bridge decisions are ported.

## Evidence

- `odoo-old/addons/snailmail_account/__manifest__.py`
- `odoo-old/addons/snailmail_account/models/account_move.py`
- `odoo-old/addons/snailmail_account/models/account_move_send.py`
- `odoo-old/addons/snailmail_account/models/res_partner.py`
- `odoo-old/addons/snailmail_account/controllers/portal.py`
- `odoo-old/addons/snailmail_account/tests/test_pingen_send.py`
- `odoo-old/addons/snailmail_account/tests/test_snailmail_on_invoice.py`
- The tests under `packages/addon-snailmail-account/tests/`
