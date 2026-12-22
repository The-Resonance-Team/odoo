# Italy sale e-invoicing (`l10n_it_edi_sale`)

The pure behavior of Odoo 20's `l10n_it_edi_sale` lives in
`packages/addon-l10n-it-edi-sale` and is exported from
`@odoo/addon-l10n-it-edi-sale`. The addon only extends `sale.order`: it adds
CIG/CUP and origin-document fields, computes a public-administration flag and
copies the values to the invoice. ORM storage, the view and translations stay
out of scope. Odoo references are to the pinned `odoo-old` 20.0 checkout at
commit `67611077d3ee`.

"Verified against source" means the unit tests assert behavior transcribed
from the cited Odoo source and its tests; it is not a differential claim
against a running Odoo.

## Scope

`addons/l10n_it_edi_sale/models/sale_order.py` (66 lines), plus
`views/sale_order_views.xml`, `i18n/` and the manifest. The columns already
exist in this repo's storage: `packages/pkg-db/prisma/models/l10n_it_edi_sale/sidecars.prisma`
declares the `SaleOrderL10nItEdiSale` sidecar for `sale.order` and
`packages/pkg-db/prisma/models/l10n_it_edi/sidecars.prisma` declares the
`account.move` and `res.partner` columns the mapping writes and reads.

## Method mapping

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `l10n_it_origin_document_type`, `_name`, `_date`, `l10n_it_cig`, `l10n_it_cup` fields | `models/sale_order.py:7-29` | `ORIGIN_DOCUMENT_TYPES` | **Ported for the selection data**, **out of scope for the field machinery**: labels and values are exported; `copy=False`, the help texts, compute/store wiring and ORM field types are storage and copy behavior. The columns are in the `SaleOrderL10nItEdiSale` sidecar (ADR 0006). |
| `l10n_it_partner_pa` compute | `models/sale_order.py:30-37` | `computeSaleOrderPartnerPa` | **Ported, verified** for a 6-character Italian code, a 7-character code on Italian and non-Italian partners, other lengths, missing country, empty/missing code and an empty partner. The `company_id` dependency has no logic behind it; resolving `partner_id.commercial_partner_id` is the caller's ORM read, so the function takes that partner's values. |
| `_l10n_it_edi_is_public_administration` | `l10n_it_edi/models/res_partner.py:34-37` | `isPublicAdministration` | **Ported, verified** for Italian and non-Italian partners and 5/6/7-character codes. This helper belongs to the parent addon: `addon-l10n-it-edi` is not present on this branch, so the same expression is implemented locally instead of imported. `ensure_one()` is not modeled; the function decides one partner. |
| `_prepare_invoice` | `models/sale_order.py:39-66` | `prepareInvoiceOriginValues`, `prepareInvoiceValues` | **Ported, verified** by the three Odoo tests (origin fields empty with CUP/CIG, one origin field filled with CUP, no PA field) and by branch edge cases: a name alone, CIG alone, empty strings and a null date. In the first branch all five invoice keys are written, empty ones included, exactly like `res.update`; the second branch forces `purchase_order` and the sale order's `name`/`date_order`; the third adds nothing. |
| `date_order` Datetime written to the Date field `l10n_it_origin_document_date` | `models/sale_order.py:62` | none | **Out of scope (ORM conversion)**: Odoo truncates the datetime when writing a Date column. The mapping passes the value through unchanged, and the Odoo test's post-write expectation (`datetime.date(2024, 3, 1)`) is recorded in the test comments. |
| View: the PA group visibility (`country_code != 'IT' or not l10n_it_partner_pa`) | `views/sale_order_views.xml:9-20` | none | **Out of scope (view)**: the arch expression and the form layout are not ported. The compute it reads is `computeSaleOrderPartnerPa`. |
| Manifest data loading (`auto_install`, `data`) | `__manifest__.py:3-16` | none | **Out of scope**: module installation and XML loading belong to the deployment layer. |
| Translations | `i18n/` | none | **Out of scope**: i18n. The English source labels are returned. |
| Odoo tests | `tests/test_edi_sale_order_pa.py` | `tests/origin-document.test.ts` | **Ported as expectations**: the three test methods' asserted invoice values are transcribed; the ORM setup (pricelist, product, tax, order confirmation and posting) is not modeled. |

## Verified versus unknown

Verified by `packages/addon-l10n-it-edi-sale/tests/` (19 tests, 28 expects):

- `origin-document.test.ts`: the three Odoo sale-order tests' expected invoice
  dictionaries, the branch precedence, key presence with empty values, empty
  strings as unset, the base-dict merge and the selection data.
- `partner-pa.test.ts`: the `l10n_it_partner_pa` truth table on
  `italian_partner_b`'s values (`country_id` IT, `l10n_it_pa_index` '123456')
  and the parent's public-administration predicate.

Unknown or not implemented:

- ORM storage, copy behavior, compute dependencies, company context and the
  commercial-partner resolution.
- The invoice write itself and any File-import/export behavior that consumes
  the copied fields in `l10n_it_edi`.
- Datetime-to-date truncation and timezone behavior on the date fields.
- Multi-record iteration: the functions decide one sale order or partner at a
  time; the caller loops.

Intentional differences:

- Plain values (`string | Date | null`) instead of recordsets, and Odoo `False`
  is represented as `null`.
- The PA predicate is duplicated from the parent addon because the parent
  package is not on this branch; if both merge, it can be replaced by
  `@odoo/addon-l10n-it-edi`'s export.

Evidence: `odoo-old/addons/l10n_it_edi_sale/` (`models/sale_order.py`,
`views/sale_order_views.xml`, `tests/test_edi_sale_order_pa.py`),
`odoo-old/addons/l10n_it_edi/models/res_partner.py:34-37`,
`odoo-old/addons/l10n_it_edi/tests/common.py:80-90` and the tests under
`packages/addon-l10n-it-edi-sale/tests/`.
