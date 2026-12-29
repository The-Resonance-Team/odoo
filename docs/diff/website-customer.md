# Website customer

## Scope

Odoo 20 `website_customer` publishes customers as references on the website:
the `/customers` list and detail pages, industry/country/tag filters, a
sitemap and a small `res.partner.tag` model. This slice adds the pure behavior
in `packages/addon-website-customer`: one root entry point, `index.ts`, with
`lib/` private. Tests import only that root file. The addon tier order is
declared in `.dependency-cruiser.cjs`: the package imports no other package,
so it sits in tier 1.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_customer/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-website-customer` and
unit-tested; it does not mean the ORM fields, controllers, routes, QWeb views,
assets or access rules around it are ported.

## Method mapping

### Controllers (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_references_per_page` | `16` | `REFERENCES_PER_PAGE` | **Ported, verified**: 20. |
| `_get_gmap_domains` | `18-33` | `getGmapDomains` | **Ported, verified** for the customers template, the parent fallback (null), the `'0'` skips, country-then-industry order and Python `int()` parsing (including `'00'` and the invalid-value error). The GoogleMap controller and the request stay in the caller. |
| `sitemap_industry` | `35-52` | `sitemapIndustryEntries`, `SITEMAP_COUNTRY_DOMAIN` | **Ported, verified** for the customers-page entry, industry and country entries, case-insensitive substring filtering and empty results. `sitemap_qs2dom`, `Industry.search`, `_read_group` and `ir.http._slug` are caller inputs; the generator becomes an array. |
| route list | `54-63` | none | **Gap**: controller routing, auth and website content registration are not ported. |
| `customers` domain | `69-81` | `buildCustomerDomain` | **Ported, verified** for the base leaves, the two `\|` prefixes with the three `ilike` leaves, and the tag `in` leaf. `_unslug` is the caller's. |
| `customers` industry groups | `84-91` | `mergeIndustryGroup`, `withIndustryFilter` | **Ported, verified** for the domain narrowing, an existing group, a missing existing industry (added with count 0 and code-point re-sorted) and a missing non-existing one. `_read_group` is the caller's. |
| `customers` industry values | `93-101` | `buildIndustryOptions`, `ALL_INDUSTRIES_LABEL` | **Ported, verified** for the all option carrying the total, group order, the empty-group False (null id) and a translated all label. |
| `customers` country fallback | `103-114` | `resolveCountryFilter` | **Ported, verified** for no country, a grouped country, the fallback when the country has no group, and no groups. |
| `customers` country values | `116-124` | `buildCountryOptions`, `ALL_COUNTRIES_LABEL` | **Ported, verified** for the all option carrying the total and the group order. The `sudo()` display name is the caller's. |
| `customers` pager URL | `129-138` | `customersUrl`, `CUSTOMERS_PAGER_SCOPE` | **Ported, verified** for the URL with industry and country; the scope constant is 7. The website pager itself is a Gap. |
| `customers` tags | `143-144` | `customerTagDomain`, `CUSTOMER_TAG_ORDER`, `customerPageState` | **Ported, verified** for the published-tags-of-displayed-partners domain, the order and the selected tag (null for 0). |
| `customers` template values | `146-161` | `customerPageState`, `searchPath`, `encodeQueryString` | **Ported, verified** for the current country/industry values and the search path, including werkzeug's quoting and list expansion. The render values around them are the caller's. |
| `customers` ORM and render | `64-162` | none | **Out of scope**: searches, `_read_group`, the pager, `request.render` and the request values. |
| `customers_detail` | `166-177` | `planCustomerDetail` | **Ported, verified** for 404 (no id, missing, unpublished), the stale-slug redirect and render. `_unslug`, `_slug`, browse and the HTTP response stay in the caller. |

### Partner tag models (`models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `res.partner.website_tag_ids` | `10-17` | none | **Gap**: many2many storage and the relation table. |
| `res.partner.get_backend_menu_id` | `19-20` | `CONTACTS_MENU_XMLID` | **Ported, verified** for the xmlid; the `env.ref` id resolution is the caller's. |
| `ResPartnerTag` model, description, mixin | `23-27` | none | **Gap**: the model and `website.published.mixin` storage. |
| `get_selection_class` | `29-32` | `PARTNER_TAG_CLASSNAME_SELECTION` | **Ported, verified**: the five bootstrap classnames with title-cased labels. |
| fields `name`, `partner_ids`, `classname`, `active` | `34-37` | `PARTNER_TAG_FIELDS`, `PARTNER_TAG_DEFAULTS`, `PARTNER_TAG_CLASSNAME_HELP` | **Ported, verified** for the field metadata and the classname/active defaults; the ORM field storage is a Gap. |
| `_default_is_published` | `39-40` | `PARTNER_TAG_DEFAULTS.isPublished` | **Ported, verified**: true. |

### Website (`models/website.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `get_suggested_controllers` | `10-13` | `getSuggestedControllers`, `REFERENCES_CONTROLLER_LABEL`, `REFERENCES_CONTROLLER_MODULE` | **Ported, verified**: appends the references tuple without mutating the list. `_url_for` and the translation are the caller's. |

### Frontend (`static/src/website_builder/customer_filter_option.js`)

| Odoo 20 member | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `CustomerFilterOption` component, template id, registry | `6-19` | none | **Gap**: the OWL component, the `google_maps` browser service and the website-options registry. |
| `hasGoogleMapsApiKey` assignment | `14` | `hasGoogleMapsApiKey` | **Ported, verified** for the `!!` key coercion; the service call stays in the caller. |

### Data, views, security and translations

| Odoo 20 file | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `__manifest__.py` | whole | none | **Out of scope**: module packaging (depends, data, demo and asset lists). |
| `views/website_customer_templates.xml` | whole | none | **Out of scope**: QWeb templates. |
| `views/res_partner_views.xml` | whole | none | **Out of scope**: views, actions and menus. |
| `security/ir.access.csv` | whole | none | **Gap**: access rules belong to the authorization layer. |
| `data/res_partner_demo.xml` | whole | none | **Out of scope**: demo data. |
| `i18n/` | whole | none | **Out of scope**: translations. |
| `tests/test_website_customers_technical_page.py` | whole | none | **Out of scope**: it only validates that the `/customers` route loads a page, which is controller behavior; no pure expectation to port. |

## Gaps

- The HTTP controllers and routes (`/customers`, `/customers/page/<page>`, the
  industry and country variants, `/customers/<partner_id>`) are not ported;
  only their pure decisions are.
- `res.partner.website_tag_ids` and the `res.partner.tag` model, its m2m
  relation table and the `website.published.mixin` fields are storage, not
  ported.
- The OWL `CustomerFilterOption` component, its template, the `google_maps`
  service and the `website-options` registry are frontend runtime, not ported.
- QWeb templates, views, menus, actions, access rules, demo data, assets and
  translations are not ported.
- The website pager is not ported; the package exposes its inputs
  (`customersUrl`, `REFERENCES_PER_PAGE`, `CUSTOMERS_PAGER_SCOPE`) but not the
  page slicing.

## Verified versus unknown

**Verified** by `packages/addon-website-customer/tests/` (65 tests across
seven files): the gmap domain, sitemap entries and country domain, the customer
search/tag domain, industry merging and filter values, country fallback and
filter values, pager URL, page selection values, tag search domain and order,
query-string encoding and search path, the detail page plan, the partner tag
selection, field metadata and defaults, the backend menu xmlid, the website
suggested controller and the API-key flag. Expected values are transcribed from
the Odoo source; no differential run against a live Odoo is included.

**Unknown**: the actual ORM group rows, the slug formats of `ir.http._slug` and
`_unslug`, the output of `sitemap_qs2dom`, translated labels, pager slicing and
page bounds, `_url_for` rewriting, and the rendering of the QWeb templates.

## Evidence

`odoo-old/addons/website_customer/controllers/main.py`,
`odoo-old/addons/website_customer/models/res_partner.py`,
`odoo-old/addons/website_customer/models/website.py`,
`odoo-old/addons/website_customer/static/src/website_builder/customer_filter_option.js`,
`odoo-old/addons/website_customer/tests/test_website_customers_technical_page.py`
and the tests under `packages/addon-website-customer/tests/`.