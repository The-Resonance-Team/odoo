# Denmark FIK localization

## Scope

Odoo 20 `l10n_dk_fik` extends `account.journal` (two invoice reference
model values, the FIK creditor number compute and constraint) and
`account.move` (FIK 71/75 payment references). The Python side is
`models/account_journal.py` (53 lines) and `models/account_move.py`
(34 lines); the rest of the addon is one journal view and translations. The
addon has no data files and no tests of its own.

The rewrite lives in `packages/addon-l10n-dk-fik`: one root entry point,
`index.ts`, with `lib/models.ts` (selection data), `lib/creditor.ts`
(creditor number), `lib/reference.ts` (payment references) and
`lib/luhn.ts` (the check digit) private. Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_dk_fik/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-l10n-dk-fik` and unit-tested; it
does not mean the ORM wiring, the view or the translations around it are
ported.

## Method mapping

### `account.journal` (`models/account_journal.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `L10N_DK_FIK_MODELS` | `6` | `FIK_REFERENCE_MODEL_NAMES`, `isFikReferenceModel` | **Ported**: the two values and membership. Evidence `tests/reference.test.ts`. |
| `invoice_reference_model` `selection_add` | `12-16` | `FIK_REFERENCE_MODELS` | **Ported** as data: value, English label, FIK prefix and payment-id width. The label translation is not ported. |
| `invoice_reference_model` `ondelete` | `17-20` | `FIK_REFERENCE_MODEL_FALLBACK` | **Ported** as data (`'odoo'`); the ORM record write is the caller's. |
| `l10n_dk_fik_creditor_number` field | `23-28` | none | **Out of scope**: stored Char field, compute dependency and view. |
| `_compute_l10n_dk_fik_creditor_number` | `30-43` | `computeFikCreditorNumber`, `fikCreditorNumber` | **Ported**: non-FIK models give null (Odoo False), FIK models strip non-digits from the first company bank account number, keep the last 8 and zero pad; no bank account gives `00000000`. Evidence `tests/creditor.test.ts`. |
| `_check_fik_creditor_number` | `45-53` | `checkFikCreditorNumber` | **Ported**: returns the ValidationError message or null; non-FIK models are skipped. The caller raises. |

### `account.move` (`models/account_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_invoice_reference_dk_fik` | `11-28` | `fikInvoiceReference` | **Ported**: digits of the move name, record-id fallback, length guard, zero fill, Luhn check digit, creditor number and the `+<prefix><...>+<creditor><` format. Odoo raises ValidationError; the port throws `FikReferenceError` with the same message. |
| `_get_invoice_reference_dk_fik_71_invoice` | `30-31` | `fikInvoiceReference('dk_fik_71', …)` | **Ported**: prefix 71, 14 payment digits. |
| `_get_invoice_reference_dk_fik_75_invoice` | `33-34` | `fikInvoiceReference('dk_fik_75', …)` | **Ported**: prefix 75, 15 payment digits. |

### Supporting helper (python-stdnum)

| Odoo 20 call | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `luhn.calc_check_digit` | `stdnum.luhn`, called at `account_move.py:25` | internal `luhnCheckDigit` in `lib/luhn.ts` | **Ported**: standard mod-10 check digit. Evidence: the two references in `tests/reference.test.ts` reproduce Odoo's account test vectors `+71<000000001234566+88655702<` and `+75<0000000001234566+88655702<` exactly (`addons/account/tests/test_structured_reference.py:53-63`). |

## Out of scope

- `views/account_journal_view.xml` and `i18n/`.
- ORM fields, stored compute dependencies, the constraint trigger and the
  selection `ondelete` hook; the package returns the values and messages the
  ORM would use.
- The `account.move` reference dispatch
  (`_get_invoice_computed_reference`, `addons/account/models/account_move.py:4550-4558`)
  and the `invoice_reference_type` variants: the FIK addon only defines the
  `_invoice` methods, and the dispatch lives in `account`.
- `res.partner.bank` storage behind `account_number`; the caller passes the
  first bank account number.
- Journal access rules and the base `invoice_reference_model` values.

## Unknown

- No differential run against Odoo. Expected values come from the source and
  the cited account test vectors.
- python-stdnum was not run in this environment; the Luhn port is checked
  against Odoo's published FIK reference vectors instead.
- Python `re.sub(r'\D', …)` and `str.isdigit()` are Unicode-aware; the port
  treats only ASCII `0-9` as digits. Every Odoo vector and realistic Danish
  bank or invoice number is ASCII.
- `str(self.id)` is modelled as `String(moveId)` for a JS safe integer.

## Intentional differences

- Recordsets and ORM fields are plain inputs; Odoo `False` is `null`.
- Messages are the English source strings of Odoo's translated messages.
- The creditor constraint returns its message instead of raising; reference
  generation throws `FikReferenceError`.
- The creditor number is typed as a string. Odoo's f-string would render a
  falsy value as `False`, a state the FIK constraint prevents.
