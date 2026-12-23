# Argentinean eCommerce (l10n_ar_website_sale) behavior

`packages/addon-l10n-ar-website-sale` ports the pure part of Odoo 20's
`l10n_ar_website_sale` addon and the tax helpers its `product.template`
overrides reach through `website_sale`. The public entry point is
`packages/addon-l10n-ar-website-sale/index.ts`; `lib/taxes.ts`,
`lib/display.ts` and `lib/checkout.ts` stay private. The functions take plain
values (country codes, prices, tax descriptions) and return one decision or
price. Recordsets, requests, views, assets and HTTP controllers are not
ported, so no database or endpoint behavior is claimed.

### Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's output; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `website.l10n_ar_website_sale_show_both_prices` compute | `l10n_ar_website_sale/models/website.py:7-12, :14-19` | `computeShowBothPrices` | **Ported, verified** for `AR`, `UY` and no fiscal country. The stored field, its `readonly=False` manual override and the `company_id` dependency wiring are ORM storage: **Gap**. |
| `res.config.settings.l10n_ar_website_sale_show_both_prices` | `models/res_config_settings.py:8-11` | none | **Out of scope**: a related-field delegation with no behavior. |
| Settings view visibility | `views/res_config_settings_views.xml:9-14` | `showBothPricesSetting` | **Ported, verified** for the `country_code == 'AR'` and `show_line_subtotals_tax_selection == 'tax_included'` condition. The QWeb markup is out of scope. |
| `product.template._get_sales_prices` (AR branch) | `models/product_template.py:7-34` | `templatePriceTaxExcluded` | **Ported, verified** for the 21% and mixed-tax vectors and the pricelist raw prices. `super()` (pricelist rules, `price_reduce`, UoM prices) is not ported: the caller passes `raw_pricelist_price`. |
| `product.template._get_additional_combination_info` (AR branch) | `:36-57` | `combinationInfoTaxExcluded` | **Ported, verified** for the mixed-tax vector. `super()` (variant combination, pricelist, availability) is not ported. |
| `_apply_taxes_to_price` | `website_sale/models/product_template.py:1228-1264` | `applyTaxesToPrice`, `resolveTaxDisplay` | **Ported**, verified through the AR vectors. The `partner` and language arguments are not modelled; `product_taxes` from the template and `taxes` from the request fiscal position are caller inputs. |
| `_get_tax_included_unit_price_from_price` | `account/models/product.py:426-445` | inside `applyTaxesToPrice` | **Ported** for the `product_taxes_after_fp` path. Fiscal-position mapping is pkg-tax's `mapTax`, not reimplemented here. |
| `_adapt_price_unit_to_another_taxes` | `account/models/account_tax.py:1344-1392` | `adaptPriceUnitToAnotherTaxes` | **Ported, verified** against all six vectors of `account/tests/test_taxes_computation.py:1092-1130` and tax-set reordering. **Gap**: Odoo's intermediate `_get_tax_details` base is unrounded; pkg-tax exposes only `computeAll`, whose totals are currency-rounded. |
| `_is_price_included` | `account/models/account_tax.py:905-925` | `isPriceIncluded` | **Ported, verified** for an override, the company setting, the document tax mode, both special modes and a negative repartition factor. Leaf taxes delegate to pkg-tax's `isPriceIncluded`; the group-tax branch is here because pkg-tax's group shape carries no price fields. |
| `_compute_price_include` | `:313-319` | `isPriceIncluded` | **Ported**, same tests. |
| `_compute_has_negative_factor` | `:476-479` | `@odoo/pkg-tax` `isPriceIncluded` (leaf branch) | **Ported in pkg-tax**, verified through the reverse-charge case of our `isPriceIncluded` test. Invoice tax repartition lines only, as in Odoo. |
| `account.tax.compute_all` | `:4872-4989` | `@odoo/pkg-tax` `computeAll` | **Used, not reimplemented**: pkg-tax owns the tax engine. Its partner, language and currency-record inputs are not modelled; the caller supplies the currency rounding. |
| `_filter_taxes_by_company` | `:4991-5000` | none | **Out of scope**: the caller supplies company-filtered taxes. |
| `website.show_line_subtotals_tax_selection` | `website_sale/models/website.py:66-70, :369-375` | none | **Not this addon**: asserted by the test but computed by `website_sale`; out of scope in this slice. |
| Product-page price update | `l10n_ar_website_sale/static/src/interactions/product_page.js:4-25` | none | **Out of scope**: the DOM write. The value it displays is `combinationInfoTaxExcluded`. |
| Product price templates | `views/templates.xml:4-37` | `showsTaxExcludedPrice` | **Ported, verified** for the truthiness of the stored price (a zero price hides the line). QWeb markup and the monetary widget are out of scope. |
| ARCA responsibility address block | `l10n_ar/views/portal_address_templates.xml:4-32` | `showArcaResponsibility`, `arcaResponsibilityClass` | **Ported** for the visibility (`:7`) and read-only (`:16-19`) decisions. **Gap / out of scope**: the `/shop/address` controller, form submission, partner write and commercial-field access rule that `l10n_ar_website_sale/tests/test_l10n_ar_website_sale.py:156-193` also asserts. |
| CUIT / DNI helpers, validations, domains | not present in this addon | none | **Not applicable**: `l10n_ar_website_sale` has no fiscal-document code; those helpers belong to `l10n_ar` / `l10n_ar_withholding`, outside this slice. |

### Verified versus unknown

Verified by `packages/addon-l10n-ar-website-sale/tests/taxes.test.ts`: the
21% price-excluded case in both displays (`1000` / `1210`), the mixed case
(27% price included plus 10.5% price excluded) giving `list_price` `1082.68`
and tax-excluded `787.40`, the white/black variant extras (`1100`/`1331`,
`1200`/`1452`), the pricelist raw prices (`1002`, `888`), the no-product-tax
early return, and the display resolution. The same file checks the six
`_adapt_price_unit_to_another_taxes` vectors transcribed from Odoo's account
tests and each branch of `_is_price_included`.

`tests/display.test.ts` checks the website-setting default, the settings
view visibility, the shared display condition, the stored-price truthiness
and the two AR price keys. `tests/checkout.test.ts` checks the ARCA
responsibility visibility on billing versus shipping addresses and outside an
Argentine fiscal country, plus the read-only class.

Unknown or not implemented:

- ORM fields, compute/store wiring, the manual setting override, access
  rules, translations, data files, views and asset bundles.
- The `website_sale` price stack around the overrides: pricelist rules,
  variant combination, UoM, currency, conversion, `price_reduce` and the
  shop/product templates.
- Request context: the current website, fiscal position, partner and
  language. Callers pass the resolved values.
- Exact floating-point parity of the intermediate base inside
  `_adapt_price_unit_to_another_taxes` (pkg-tax rounds `computeAll` totals).
- The `/shop/address` HTTP flow and the ARCA responsibility write.
- QWeb rendering and the product-page DOM update.

Evidence: `odoo-old/addons/l10n_ar_website_sale/` (models, views, static,
tests), `odoo-old/addons/website_sale/models/product_template.py`,
`odoo-old/addons/account/models/account_tax.py`,
`odoo-old/addons/account/models/product.py`,
`odoo-old/addons/account/tests/test_taxes_computation.py`,
`odoo-old/addons/l10n_ar/views/portal_address_templates.xml`, and the tests
under `packages/addon-l10n-ar-website-sale/tests/`.