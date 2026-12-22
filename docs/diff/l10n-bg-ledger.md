# Bulgaria localization ledger behavior

`packages/addon-l10n-bg-ledger` ports the pure behavior of Odoo 20's
`l10n_bg_ledger` addon. The addon only extends `account.journal` and
`account.move` with Bulgarian VAT document selections and two computes, so the
port is a small set of tables and decision functions. The public entry point is
`packages/addon-l10n-bg-ledger/index.ts`; `lib/document-types.ts`,
`lib/journal-defaults.ts` and `lib/move-document.ts` stay private.
Recordsets, stored fields, views and translations are not ported, so no ORM or
UI behavior is claimed.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases are
checked against values transcribed from the Odoo method; "Unknown" means no
evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `account.journal._l10n_bg_document_type_selection_values` | `l10n_bg_ledger/models/account_journal.py:11-26` | `BG_DOCUMENT_TYPES` | **Ported, verified** for all 13 rows, their order and unique codes. The labels are the English source strings. |
| `account.move._l10n_bg_document_type_selection_values` | `l10n_bg_ledger/models/account_move.py:22-37` | `BG_DOCUMENT_TYPES` | **Ported, verified**: the Odoo method repeats the journal list verbatim, so the port shares one table. |
| `account.journal.l10n_bg_customer_invoice`, `l10n_bg_credit_notes`, `l10n_bg_debit_notes` defaults | `l10n_bg_ledger/models/account_journal.py:7-9` | `BG_JOURNAL_DOCUMENT_DEFAULTS` | **Ported, verified**: `01` customer invoices, `03` credit notes, `02` debit notes. The fields themselves are ORM storage and are not modelled. |
| `account.move.l10n_bg_exemption_reason` selection | `l10n_bg_ledger/models/account_move.py:16-20` | `BG_EXEMPTION_REASONS` | **Ported, verified** for the three reasons. There is no compute or default in Odoo. |
| `account.move._compute_l10n_bg_document_type` | `l10n_bg_ledger/models/account_move.py:39-48` | `computeBgDocumentType` | **Ported, verified** for every branch: no journal, debit origin present and the field installed, debit origin ignored when the field is absent, unset debit origin, invoice/bill, credit note, other move types (including receipts) and unset journal selections. `assigned: false` is Odoo assigning nothing and keeping the current value. |
| `account.move._compute_l10n_bg_document_number` | `l10n_bg_ledger/models/account_move.py:50-58` | `computeBgDocumentNumber` | **Ported, verified** for draft, posted and cancelled moves; sale documents with receipts; vendor documents and entries; and Odoo false name/ref. |
| `account.move.is_sale_document(include_receipts=True)` (dependency of the number compute) | `addons/account/models/account_move.py:7394-7401` | `isSaleDocument` | **Ported, verified** for `out_invoice`, `out_refund`, `out_receipt` with and without receipts, `in_invoice`, `in_refund`, `in_receipt` and `entry`. Re-implemented locally because `addon-account` does not export its move-type helper from its entry point. |

### Not ported

| Area | Status | Why |
| --- | --- | --- |
| Field definitions (`l10n_bg_document_type` selection/compute/store/readonly/copy, `l10n_bg_document_number` compute, journal selections) | **Out of scope** | ORM storage and compute wiring; the port keeps the pure decisions and the tables. |
| Multi-record compute loops | **Ported as per-record functions** | Odoo iterates a recordset; `computeBgDocumentType` and `computeBgDocumentNumber` decide one move and the caller loops. |
| Views (`views/account_journal_views.xml`, `views/account_move_views.xml`) | **Out of scope** | UI inheritance, groups, tree columns and the document-type filter. |
| Translations (`i18n/bg.po`, `i18n/l10n_bg_ledger.pot`) | **Gap** | Only the English source labels are returned; the Bulgarian translations are not ported. |
| `l10n_bg` chart of accounts and tax data | **Out of scope** | Another addon the ledger depends on, not part of the reference path; its data loading belongs to a separate localization port. |

### Verified versus unknown

Verified by `packages/addon-l10n-bg-ledger/tests/document-types.test.ts` and
`tests/move-document.test.ts`: the selection tables, the journal defaults and
every branch of both computes, with expected values transcribed from the Python
source.

Unknown:

- The addon ships no Odoo tests, and no live Odoo differential was captured,
  so parity rests on reading the source, not on comparing outputs.
- ORM behavior: stored/compute triggers, `readonly=False` writes,
  `copy=False`, recordset iteration and the `debit_origin_id` field registry.
- View visibility and Bulgarian translations.
- Whether an existing journal without a value for the new selections behaves
  like the field default after module installation; the port models an unset
  selection as null, which the compute copies as Odoo false.

Evidence: `odoo-old/addons/l10n_bg_ledger/models/account_journal.py`,
`models/account_move.py`, `views/`, `i18n/`,
`odoo-old/addons/account/models/account_move.py:7394-7401`,
`odoo-old/addons/account_debit_note/models/account_move.py:10`, and the tests
under `packages/addon-l10n-bg-ledger/tests/`.
