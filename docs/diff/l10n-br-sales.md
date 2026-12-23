# Brazil sale localization behavior

`packages/addon-l10n-br-sales` ports the pure behavior of Odoo 20's
`l10n_br_sales` addon. The addon only overrides two `sale.order` methods that
choose Brazil-specific QWeb templates when the company's country is Brazil;
everything else it ships is templates, translations and manifest data. Odoo
references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

"Verified against source" means the unit tests assert behavior derived from
the cited source; no runtime differential against Odoo was run.

## Scope

Ported: `_get_name_portal_content_view` and `_get_name_tax_totals_view`, as
`portalContentViewName` and `taxTotalsViewName`; `isBrazilCompany` is the
shared `company_id.country_code == 'BR'` predicate. Views, reports,
translations, manifest loading and the recordset (`ensure_one`) stay out.

## sale_order.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Portal content view | `_get_name_portal_content_view` (`models/sale_order.py:9-11`) | `portalContentViewName` in `lib/templates.ts` | **Ported**: `BR` returns `l10n_br_sales.sale_order_portal_content_brazil`; every other value returns sale's `sale.sale_order_portal_content` (`addons/sale/models/sale_order.py:2439-2446`). Evidence: `tests/templates.test.ts`, 2 tests. |
| Tax totals view | `_get_name_tax_totals_view` (`models/sale_order.py:13-15`) | `taxTotalsViewName` in `lib/templates.ts` | **Ported**: `BR` returns `l10n_br_sales.document_tax_totals_brazil`; every other value returns sale's `sale.document_tax_totals` (`addons/sale/models/sale_order.py:2448-2454`). Evidence: `tests/templates.test.ts`, 2 tests. |

## Out of scope

| Odoo 20 artifact | Source | Why |
| --- | --- | --- |
| Manifest data loading | `__manifest__.py:10-14` | Loads the views and reports below. |
| `sale_order_portal_content_brazil` | `views/sale_portal_templates.xml:3-15` | View inheritance: hides the tax details and swaps the totals table for `document_tax_totals_brazil`. |
| `report_saleorder_document` override | `report/sale_order_templates.xml:3-11` | Report dispatch: the standard report template gets `doc.company_id.country_code != 'BR'` added to its `t-if`, and Brazil calls `report_saleorder_document_brazil` instead. Its predicate is the same exact `'BR'` comparison ported above. |
| `report_saleorder_document_brazil` | `report/sale_order_templates.xml:13-22` | View inheritance: hides the tax details and swaps in `document_tax_totals_brazil` with `doc.tax_totals`. |
| `document_tax_totals_brazil` | `report/report_invoice_templates.xml:3-5` | View inheritance: `<t t-as="subtotal" position="replace"/>` removes the subtotal loop (the subtotal rows and their tax group rows), leaving the rounding and total rows. |
| pt_BR translations | `i18n/pt_BR.po`, `i18n/l10n_br_sales.pot` | Translation loading. |

## Unknown

- No runtime differential against Odoo was run: expected template names are
  transcribed from the pinned source.
- `res.company.country_code` is the caller's input; the port reads no company,
  country or database. Odoo False is `null`.
- Multi-record behavior: Odoo calls `ensure_one()` first; the pure functions
  decide one company at a time and the caller enforces the singleton.
- Template rendering is not modeled, so the rows the Brazil tax totals view
  displays are documented above, not claimed as tested.

## Intentional differences

- Odoo returns the template xmlid through `super()`; the port returns the
  Odoo 20 strings directly, so a future change to sale's default template is a
  visible difference until the constant is updated.
