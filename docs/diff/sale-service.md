# Sale service

## Scope

Odoo 20 `sale_service` (Sales - Service) extends `sale.order.line` so that
service lines are named with their order, partner and unit price in the
services apps, and so that the service line name search does not join
`sale_order` unnecessarily. At the pin the Python side is one file,
`models/sale_order_line.py` (91 lines), plus one OWL component,
`static/src/components/so_line_create_button/` (a 52-line JS file, XML
template and SCSS). The rest is `__init__.py`, `__manifest__.py` and
`i18n/`.

The rewrite lives in `packages/addon-sale-service`: one root entry point,
`index.ts`, with `lib/service-line.ts` (the service classification and its
domain), `lib/display-name.ts` (the display-name and additional-name
overrides), `lib/name-search.ts` (the optimized search plan) and
`lib/create-button.ts` (the dialog context and saved-line link) private.
Tests import only the root file. The package imports no other workspace
package.

The tier order is declared in `.dependency-cruiser.cjs`: `addon-sale-service`
sits in tier 5, above `addon-sale-management` (tier 4), matching the
`sale_service` manifest dependency (`sale_management`). There is no import,
so no workspace dependency is declared.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sale_service/` unless stated otherwise). Line
numbers are that checkout's.

"Verified" means the listed unit tests assert the behavior derived from the
cited source; it is not a differential claim against a running Odoo.
`sale_service` ships no `tests/` directory at the pin, so expectations come
from the source alone.

## Method mapping

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_name_search_services_index` | `11` | none | **Gap**: a partial SQL index on the stored `is_service` column; schema and storage are out of scope. |
| `is_service` field definition | `14` | `computeIsService` (the value decision) | **Partially ported**: the boolean is `product_id.type == 'service'`, tested through `computeIsService`. Gaps: the stored field, `compute_sudo`, `export_string_translation` and `init_storage` are ORM/storage. Evidence: `tests/service-line.test.ts`. |
| `_domain_sale_line_service` | `16-30` | `saleLineServiceDomain` | **Ported, verified**: the default `is_service` leaf, then `is_expense` and `state in (draft, sale, sent)`, each dropped by its `check_<leaf>` kwarg; `is_service` has no flag. Evidence: `tests/service-line.test.ts`. |
| `_compute_is_service` | `32-37` | `computeIsService` | **Ported, verified** for the decision. The `fetch` calls and the field assignment stay in the caller. Evidence: `tests/service-line.test.ts`. |
| `_compute_display_name` | `39-53` | `planServiceLineDisplayNames` | **Ported, verified** for the service branch: gated by `formatted_display_name`, the name `order - product --(partner)--` and the `with_price_unit` suffix; every other line is returned in `baseLineIds` for the base compute. Gaps: the base (super) compute is not ported here or in `addon-sale`, and `format_amount` is a callback (see Gaps). Evidence: `tests/display-name.test.ts`. |
| `_init_column_is_service` | `55-62` | none | **Gap**: the SQL `UPDATE` that backfills the stored column from `product_template.type`. |
| `_additional_name_per_id` | `64-79` | `computeAdditionalNamePerId` | **Ported, verified** for the override: the base names are copied, `hide_partner_ref` starts empty, and with `with_price_unit` a group of several lines of the same order and product that are all services becomes `- {price} {base}` (`- {price}` without a base). Gap: the base partner display (`_get_partner_display`, `sale_order_line.py:2219-2223`) is not ported in `addon-sale`; `baseNames` is caller input. Evidence: `tests/display-name.test.ts`. |
| `name_search` | `81-91` | `planServiceLineNameSearch` | **Ported, verified** for the branch decision and its plan: only with a non-empty domain containing the exact `('is_service', '=', True)` leaf, a `like`/`ilike` operator and a non-null limit; then `display_name <operator> name` is ANDed first, with `fields ['display_name']`, the limit and order `order_id.id DESC, sequence, id`. Gap: running `search_fetch` and the base `name_search` are the caller's. Evidence: `tests/name-search.test.ts`. |

### `SoLineCreateButton` (`static/src/components/so_line_create_button/so_line_create_button.js`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `openSalesOrderDialog` context | `22-33` | `planSalesOrderDialog` | **Ported, verified**: title `Create Sales Order`, model `sale.order`, the field context spread, `form_view_ref` from `so_form_view_ref`, `default_company_id` from the context or the active company when falsy, `default_user_id`, `hide_pdf_quote_builder: true`. Out of scope: the dialog service and `FormViewDialog`. Evidence: `tests/create-button.test.ts`. |
| `onRecordSaved` | `34-41` | `planServiceLineLink` | **Ported, verified**: the first id returned for the created order becomes `sale_line_id.id`. Out of scope: the RPC to `get_first_service_line` (defined outside this addon) and `record.update`. Evidence: `tests/create-button.test.ts`. |
| `SoLineCreateButton` component, `m2oProps` and registry | `1-21`, `45-52` | none | **Out of scope**: the OWL component, props, template, `Many2One` component, `computeM2OProps` and the field registry entry. |
| manifest | `__manifest__.py` | none | **Out of scope**: `depends ['sale_management']` (represented by the tier order) and the backend assets glob. |
| translations | `i18n/` | none | **Out of scope**: i18n. |

## Gaps

- **Storage**: the stored `is_service` boolean (`compute_sudo`, the
  `init_storage` hook), the `_init_column_is_service` SQL backfill and the
  `_name_search_services_index` partial index are database concerns.
- **Base display name**: `sale.order.line._compute_display_name` (the
  `super` call of `:53`) is not ported in this package or in `addon-sale`.
  `planServiceLineDisplayNames` returns the lines that need it in
  `baseLineIds`; the sudo and language context of the base compute are ORM
  too.
- **Base partner display**: `super()._additional_name_per_id()` is
  `_get_partner_display` (`addons/sale/models/sale_order_line.py:2219-2223`),
  which reads the commercial partner's `ref` or `name`. It is not ported;
  the caller supplies `baseNames`.
- **Search execution**: `search_fetch`, the `(id, display_name)` result
  pairs and the base `name_search` are the caller's.
- **Currency formatting**: `format_amount` is a caller callback. The
  packages have no currency formatter (`pkg-currency` is arithmetic only), so
  the locale, symbol and rounding stay with the caller.
- **Browser side**: the OWL component, the dialog service, the form view
  dialog, the RPC to `get_first_service_line` and the `record.update` are
  not ported. `get_first_service_line` is not defined in this addon at the
  pin, only called.

## Verified versus unknown

**Verified** by `packages/addon-sale-service/tests/` (45 tests, 69 expects
across 4 files): the service domain with every flag combination; the service
product-type test; the display-name gate, service name and price suffix, the
missing-formatter error and the base-line split; the additional-name base
copy, `hide_partner_ref`, group size, all-service condition, grouping by order
and product, price and base suffix and the formatter currency; the name-search
branch for each condition, the ANDed domain, fields, order and limit; the
dialog context and the first-id link.

**Unknown**:

- No differential run against a running Odoo.
- The exact `format_amount` output for a locale and currency: it is the
  caller's formatter.
- The insertion order of the additional-name map: only its content is
  asserted.
- The stored `is_service` values in an installed database and the query plan
  the partial index serves.

## Intentional differences

- Odoo's `Domain & Domain` serializes the conjunction with `'&'` prefixes;
  the plan returns the equivalent flat implicit-AND list.
- `onRecordSaved` leaves `id` undefined when no service line is returned; the
  plan normalizes it to `null`.
- Record ids are opaque `number | string`; `name_per_id` is a `Map`, not a
  dict.
- Labels are English, the source of Odoo's translated strings; translation
  happens in the caller.

## Evidence

- `odoo-old/addons/sale_service/models/sale_order_line.py`
- `odoo-old/addons/sale_service/static/src/components/so_line_create_button/so_line_create_button.js`
- `odoo-old/addons/sale_service/__manifest__.py`
- `packages/addon-sale-service/tests/`
