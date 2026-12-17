# Account debit note

## Scope

Odoo 20 `account_debit_note` links a debit note to its origin invoice. Its
Python side is `models/account_journal.py` (18 lines),
`models/account_move.py` (52) and `wizard/account_debit_note.py` (96). The
rest of the addon is views, the invoice report inheritance, security and
translations.

The rewrite lives in `packages/addon-account-debit-note`: one root entry
point, `index.ts`, with `lib/debit-note.ts` (wizard decisions) and
`lib/debit-sequence.ts` (journal and move sequence decisions) private. Tests
import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/account_debit_note/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-account-debit-note` and
unit-tested; it does not mean the ORM copy, writes or the window action are
ported.

## Method mapping

### `account.journal` (`models/account_journal.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `debit_sequence` field | `7-13` | none | **Out of scope**: field storage and compute wiring; the value is an input. |
| `_compute_debit_sequence` | `15-18` | `computeDebitSequence` | **Ported**: sale and purchase journals. |

### `account.move` (`models/account_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `debit_origin_id`, `debit_origin_move_type`, `debit_note_ids`, `debit_note_count` fields | `10-14` | none | **Out of scope**: field storage. |
| `_compute_debit_count` | `16-22` | `countDebitNotes` | **Ported**: per-origin counts with Odoo's 0 default. The `_read_group` is the caller's. |
| `action_view_debit_notes` | `24-27` | none | **Out of scope**: window action. |
| `action_open_debit_note_origin_entry` | `29-32` | none | **Out of scope**: window action. |
| `action_debit_note` | `34-36` | none | **Out of scope**: window action. |
| `_get_last_sequence_domain` | `38-42` | `debitOriginFilter` | **Ported** for the decision: with a dedicated debit sequence, filter NOT NULL for a debit note and NULL otherwise. The SQL composition is the caller's. |
| `_get_starting_sequence` | `44-52` | `computeStartingSequence` | **Ported**: the 'D' prefix for a debit note on a sale/purchase invoice in a debit-sequence journal. |

### `account.debit.note` wizard (`wizard/account_debit_note.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `move_ids`, `date`, `reason`, `journal_id`, `copy_lines`, `move_type`, `journal_type`, `country_code` fields | `16-28` | none | **Out of scope**: field storage; the values are inputs. |
| `default_get` | `30-41` | `checkDebitMoves` | **Ported** for the validation messages in Odoo order (posted, not already debited, allowed types). Setting `move_ids` is the caller's. |
| `_compute_from_moves` | `43-47` | `computeDebitMoveType` | **Ported**: the shared type or null. |
| `_compute_journal_type` | `49-52` | `computeDebitJournalType` | **Ported**: purchase for vendor bills/refunds, sale otherwise. |
| `_prepare_default_values` | `54-70` | `prepareDebitDefaultValues` | **Ported**: the refund-to-invoice type flip, ref, date, invoice date flag, journal, origin link, and the line-clearing command. Evidence: `tests/test_out_debit_note.py:12-50`. |
| `create_debit` | `72-96` | `buildDebitAction` | **Ported** for the returned action shape (form for one move, filtered list for several). The `copy` and move creation are **Out of scope**. |

### Predicates from `account`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `account.move.is_refund` | `addons/account/models/account_move.py:7424-7425` | `isRefundMoveType` | **Ported**: out/in refund. |
| `account.move.is_invoice(include_receipts)` | `addons/account/models/account_move.py:7387-7388` with `7400-7410` | `isInvoiceMoveType` | **Ported**: sale or purchase document, receipts optional. |

## Out of scope

- Views (`account_move_view.xml`, `account_journal_views.xml`,
  `report_invoice.xml`), the wizard view, security and translations.
- The ORM copy, create and writes in `create_debit`, sequence allocation and
  the SQL condition composition.
- Window actions and the invoice report.
- The `account` base models this addon extends.

## Unknown

- No differential run against Odoo. Expected values come from the source and
  the cited `tests/test_out_debit_note.py` cases.
- `_compute_from_moves` indexes `move_ids[0]`; with an empty selection Odoo
  raises IndexError. The port returns null; the wizard flow always has moves,
  but the empty case is not verified.
- `create_debit`'s action context uses the last loop iteration's move type;
  the port requires it as an input, so the multi-origin behavior is caller
  defined.
- The copy semantics of `account.move.copy` (state, names, lines) are not
  ported or verified.

## Intentional differences

- Recordsets and ORM fields are plain input objects; Odoo `False` is `null`;
  record ids are numbers.
- The window action is a plain object with camelCase keys; Odoo's domain
  tuples are arrays.
- Messages are returned in English, the source of Odoo's translated strings.
