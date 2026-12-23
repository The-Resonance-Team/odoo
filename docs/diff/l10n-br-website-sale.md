# Brazil website sale

## Scope

`packages/addon-l10n-br-website-sale` ports the pure part of Odoo 20's
`l10n_br_website_sale`. At the pinned source the addon has no Python model
code: `__init__.py` imports nothing, `__manifest__.py` depends on `l10n_br`
and `website_sale` with `auto_install`, and the only behavior is
`views/templates.xml`. That file inherits two `website_sale` templates and
appends Bootstrap classes to three rows. The public entry point is
`packages/addon-l10n-br-website-sale/index.ts`; `lib/totals-display.ts`
stays private. Recordsets, ORM fields, the view engine and the base templates
are not ported, so no database or rendering behavior is claimed.

## Method mapping

Status is per decision, not general parity. `classAdd` is the value of the
inherited `t-attf-class` `add` expression, which Odoo appends to the row's
existing class with a space separator.

| Odoo 20 reference | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `website_sale.total` inherit: `o_order_total_untaxed` class add | `views/templates.xml:4-7` | `websiteSaleTotalRowDecisions` row `o_order_total_untaxed`: `d-none` when the country code is `BR`, otherwise `''` | **Ported, verified** |
| `website_sale.total` inherit: `o_order_total` class add | `views/templates.xml:8-10` | `websiteSaleTotalRowDecisions` row `o_order_total`: `border-top` when the country code is not `BR`, otherwise `''` | **Ported, verified** |
| `website_sale.order_tax_lines` inherit: `o_order_total_taxes` class add | `views/templates.xml:12-16` | `websiteSaleTotalRowDecisions` row `o_order_total_taxes`: `d-none` when the country code is `BR`, otherwise `''` | **Ported, verified** |
| Manifest dependencies and `auto_install` | `__manifest__.py` | none | **Out of scope**: module registry and dependency graph |
| View XML loading, template inheritance, QWeb rendering and the class merge with each base template | `views/templates.xml` | none | **Out of scope**: view engine; the inherited `website_sale` templates are not part of this port |
| Translations | `i18n/l10n_br_website_sale.pot`, `i18n/pt_BR.po` | none | **Out of scope**: translations |

The reference addon contains no CPF/CNPJ helpers, no checkout or address
Python and no validation or domain builders, so none are claimed.

### Verified versus unknown

Verified by `packages/addon-l10n-br-website-sale/tests/totals-display.test.ts`:
for `BR` the untaxed total and the tax lines get `d-none` while the order
total gets no border; for every other value the rows keep their base classes
and the order total gets `border-top`. The non-Brazil vectors include
`US`, `br`, `BRA`, `'BR '`, the empty string and Odoo's `False`/unset
country, because Odoo evaluates the expressions as case-sensitive Python
string comparisons. The test also pins the template and row targets and their
document order.

Unknown or not implemented:

- `website.company_id` and `country_code` record resolution; the rewrite
  takes the country code as a plain value.
- The class merge with the base templates' existing `t-attf-class` values and
  the final rendered HTML.
- The module's XML data loading, translations and `auto_install` wiring.

Evidence: `odoo-old/addons/l10n_br_website_sale/views/templates.xml`,
`__manifest__.py`, `__init__.py`, `i18n/`, and the tests under
`packages/addon-l10n-br-website-sale/tests/`.
