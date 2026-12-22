# DIN 5008 expense localization behavior

`packages/addon-l10n-din5008-expense` ports the pure, DB-free behavior of
Odoo 20's `l10n_din5008_expense` addon, which layers the DIN 5008 document
layout over the expense report. The public entry point is
`packages/addon-l10n-din5008-expense/index.ts`; implementation stays private
under `lib/`. The addon has no Python model code: its whole payload is one
inherited QWeb template, so the port is the document-title decision that
template makes and the h2 title chain it feeds. ORM loading, views, QWeb
rendering and translations are not ported.

The base layout is `packages/addon-l10n-din5008` (ledger entry:
[DIN 5008 localization](l10n-din5008.md)). It is not a dependency of this
package: the h2 resolver takes the base title as an input string, so the two
packages stay independently importable.

Status is per method, not general parity. "Verified" means the listed cases
are checked against expected values transcribed from the Odoo source; no Odoo
unit tests ship for this addon. "Unknown" means no evidence.

## Method mapping

| Odoo 20 unit | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `report_expense` title override | `l10n_din5008_expense/report/hr_expense_report.xml:3-11`, title at `:5-9` | `expenseDocumentTitle` | **Ported, verified** for an `hr.expense` document, another model and no document. The override sets `din5008_document_title` before the `page o_content_pdf` div; the title is "Expenses Report" only when `o and o._name == 'hr.expense'`. The whitespace QWeb leaves around the empty span is not modelled. |
| DIN 5008 h2 title chain | `l10n_din5008/report/din5008_report.xml:105-114` | `din5008DocumentTitle` | **Ported, verified** for the `not o and not docs` "Invoice" fallback (which wins even over a title), title precedence, empty-title fallthrough, `o.name`, a model without a `name` field, an empty name, and the `o = docs[0]` fallback at `:108`. |
| Expense report h2 | `hr_expense_report.xml:5-9` and `din5008_report.xml:105-114` | `expenseReportTitle` | **Ported, verified** as the composition: "Expenses Report" for an expense, the name fallback for another document and "Invoice" with no records. |
| `hr_expense.report_expense` body | `hr_expense/report/hr_expense_report.xml:3-90` | — | **Out of scope**: QWeb markup, `general_info` values and the expense table. `addon-hr-expense` owns the expense model behavior. |
| Address block for `hr.expense` | `din5008_report.xml:101-103`, `:245-270` | — | **Out of scope** here: inherited unchanged from the base layout, which fills it only for `account.move`; the expense addon adds nothing. |
| Information block for `hr.expense` | `din5008_report.xml:80-92`, `:201-243` | — | **Out of scope** here: same, only `account.move` is filled, so the expense report has no DIN information block. |
| Footer sections | `din5008_report.xml:118-159` | — | **Out of scope** here: no expense-specific change. The base footer reads company data only and is ported in `addon-l10n-din5008`. |
| Snailmail recipient | `din5008_report.xml:94-98` | — | **Out of scope** here: inherited unchanged; base ledger. |
| Expense report action | `hr_expense_report.xml:106-113` | — | **Out of scope**: `hr_expense` data, not this addon. |
| Translations | `i18n/de.po`, `fr.po`, `it.po`, `l10n_din5008_expense.pot` | — | **Out of scope**: no translated strings are ported; "Expenses Report" is returned in English. |
| Manifest metadata | `__manifest__.py` | — | **Out of scope**: `depends` and `auto_install` are module metadata. |

## Verified versus unknown

Verified by `packages/addon-l10n-din5008-expense/tests/document-title.test.ts`:

- the expense override for `hr.expense`, another model and no document;
- the h2 chain: "Invoice" without records, title precedence, empty title
  fallthrough, `o.name`, a model without a name field, a null name and the
  `docs[0]` fallback;
- the composed expense report title for an expense, a non-expense document
  and no records.

Unknown or not implemented:

- QWeb view inheritance matching (`hasclass('page', 'o_content_pdf')`) and the
  actual rendering order that makes the title visible to the layout.
- The truthiness of whitespace-only markup: the empty span is modelled as
  null, while QWeb might render indentation text.
- ORM recordsets, the report action, `general_info`, translations and the
  rendered PDF/HTML output.

Evidence: `odoo-old/addons/l10n_din5008_expense/` (all files cited above),
`odoo-old/addons/l10n_din5008/report/din5008_report.xml`,
`odoo-old/addons/hr_expense/report/hr_expense_report.xml` and the tests under
`packages/addon-l10n-din5008-expense/tests/`.
