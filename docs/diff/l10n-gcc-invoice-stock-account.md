# GCC invoice stock account

## Scope

Odoo 20 `l10n_gcc_invoice_stock_account` extends the invoice report for a GCC
company: it inherits the bilingual invoice document from `l10n_gcc_invoice`
and appends Arabic or English captions to the three header cells of the
SN/LN (serial number / lot number) table that `stock_account` adds. The addon
has no Python models: at the pinned checkout it is only `__init__.py` (the
license header), `__manifest__.py` (depends on `l10n_gcc_invoice` and
`stock_account`, loads one view, `auto_install`) and
`views/report_invoice.xml` (17 lines). There are no tests and no `i18n/`.

The rewrite lives in `packages/addon-l10n-gcc-invoice-stock-account`: one root
entry point, `index.ts`, with `lib/snln-headers.ts` private. Tests import only
the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_gcc_invoice_stock_account/` unless stated
otherwise). Line numbers are that checkout's.

"Ported" means the pure payload is in
`addon-l10n-gcc-invoice-stock-account` and unit-tested; it does not mean the
QWeb inheritance, the report rendering or the SN/LN values around it are
ported.

## Method mapping

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `__init__.py` | `1-2` | none | **Out of scope**: empty Python package marker, no imports. |
| manifest `depends`, `data`, `auto_install` | `__manifest__.py:9-14` | none | **Out of scope**: module metadata and ORM view loading. |
| template `l10n_gcc_report_invoice_document_with_snln` and its `inherit_id` | `views/report_invoice.xml:3` | `SNLN_INVOICE_TEMPLATE`, `GCC_INVOICE_DOCUMENT_TEMPLATE` | **Ported** as the template identity. Applying the inheritance to the parent arch is out of scope. Evidence: `tests/snln-headers.test.ts`. |
| xpath `//table[@name='invoice_snln_table']//th` position inside | `views/report_invoice.xml:4-7` | `snlnHeaderExtras('product', display)`, `SNLN_HEADER_LABELS.product` | **Ported** for the payload: the Arabic span when `display_in_ar`, then the English span when `display_in_en` (lines 5-6), each after a `<br/>`. `locate_node` (`odoo/tools/template_inheritance.py:71-106`) keeps only the first xpath match, so this is the product header. Evidence: `tests/snln-headers.test.ts`; no Odoo test. |
| xpath `//th[2]` position inside | `views/report_invoice.xml:8-11` | `snlnHeaderExtras('quantity', display)` | **Ported** likewise: Arabic `الكمية` (line 9), English `Quantity` (line 10). |
| xpath `//th[3]` position inside | `views/report_invoice.xml:12-15` | `snlnHeaderExtras('lot', display)` | **Ported** likewise: Arabic `الرقم التسلسلي/رقم الدفعة` (line 13), English `SN/LN` (line 14). |
| `display_in_ar`, `display_in_en` | `l10n_gcc_invoice/views/report_invoice.xml:10-12` | input flags of `snlnHeaderExtras` | **Out of scope**: set by the parent addon's template from the GCC country check, the dual-language setting and `lang_sec`; consumed here as booleans. The parent package is not present in this checkout. |
| `invoice_snln_table` and `_get_invoiced_lot_values` | `stock_account/views/report_invoice.xml:8-28` | none | **Out of scope**: the table itself is `stock_account`'s; the lot values behind it belong to `stock_account`'s move-line logic, not to this addon. |

## Out of scope

- QWeb template inheritance, rendering and the report engine.
- The `stock_account` SN/LN table, its `_get_invoiced_lot_values` rows and
  the `group_lot_on_invoice` group.
- The `l10n_gcc_invoice` bilingual document and the flags it sets.
- ORM view loading through the manifest and module installation
  (`auto_install`).
- Translations: the appended texts are literal XML with
  `t-translation="off"`, and the addon ships no `i18n/`.

## Unknown

- No differential run against Odoo. The addon ships no tests, so expected
  values are transcribed from the XML.
- `display_in_ar` and `display_in_en` cannot both be true in the parent
  template (one `lang_sec` decides). The port keeps the two independent
  `t-if` conditions and pins the both-true output as a literal reading, not
  a reachable Odoo state.
- The first-match behavior of the `//th` xpath comes from reading
  `locate_node` in the pinned source; it is not verified by running Odoo.
- The parent `l10n_gcc_invoice` package is absent from this worktree, so the
  inheritance chain is neither rendered nor integration-tested.

## Intentional differences

- Markup (`<br/>`, `<span>`, `t-if`) becomes ordered payload objects with
  the column and language; the caller renders.
- Texts are returned as written in Odoo (untranslated), since the template
  disables translation for them.
