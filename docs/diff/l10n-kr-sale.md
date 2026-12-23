# Korea localization - sales

## Scope

Odoo 20 `l10n_kr_sale` is a bridge between the Korean localization
(`l10n_kr`) and Sales. Its whole Python surface is one `sale.order`
extension, `models/sale_order.py`: a `l10n_kr_issuance_type` selection field,
its compute, and two invoice-mapping overrides. The rest of the addon is a
form view (`views/sale_order_views.xml`), translations and the manifest.

`packages/addon-l10n-kr-sale` ports the pure, DB-free behavior. The public
entry point is `packages/addon-l10n-kr-sale/index.ts`; `lib/issuance.ts`
(the compute) and `lib/invoice.ts` (the invoice mapping) stay private.
Functions take plain values and return plain values: no recordset, ORM,
database, context or translation.

The parent `l10n_kr` package is not present on this branch. The proof of
issuance selection (`L10N_KR_ISSUANCE_TYPES`) is therefore not redefined
here: the port accepts the value as a plain string and never validates or
normalizes it, exactly as the Odoo compute passes the partner default
through (the ORM selection field is what constrains it).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_kr_sale/` and `addons/l10n_kr/`).

## Method mapping

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SaleOrder.l10n_kr_issuance_type` field | `models/sale_order.py:10-19` | `KR_SALE_ISSUANCE_FIELD` | **Partially ported**: the field name is exported. The selection list is the parent's (`l10n_kr/models/res_partner.py:4-10`), not this addon's, so it is not duplicated; `compute`, `store`, `readonly` and `init_storage` are ORM/storage wiring and are out of scope. Evidence: `tests/issuance.test.ts`. |
| `_compute_l10n_kr_issuance_type` | `models/sale_order.py:21-27` | `computeKrSaleIssuanceType` | **Ported** for one order: a KR fiscal country copies `partner_id.commercial_partner_id.l10n_kr_default_issuance_type`, any other country clears it (Odoo `False` becomes `null`). The recordset loop is the caller's. Evidence: `tests/issuance.test.ts`. |
| `_get_invoice_grouping_keys` | `models/sale_order.py:29-32` | `krSaleInvoiceGroupingKeys` | **Ported**: the super keys plus `l10n_kr_issuance_type`, appended without deduplication. The sale super list (`sale/models/sale_order.py:1938-1948`) is passed by the caller. Evidence: `tests/invoice.test.ts`. |
| `_prepare_invoice` | `models/sale_order.py:34-39` | `krSalePrepareInvoiceValues` | **Ported** for the extension: for a KR company the order's proof of issuance is written to the invoice values (Odoo `False` becomes `null`) and overwrites any existing key; another company returns the super values unchanged. The sale super body (`sale/models/sale_order.py:1840-1893`) is not ported; the caller supplies its values. Evidence: `tests/invoice.test.ts`. |
| View `view_order_form_l10n_kr` | `views/sale_order_views.xml:3-13` | none | **Out of scope**: view/UI, including the `country_code != 'KR'` invisible modifier. |
| Translations | `i18n/l10n_kr_sale.pot`, `i18n/ko.po` | none | **Out of scope**: i18n; the English selection labels are the parent's source strings. |
| Manifest | `__manifest__.py` | none | **Out of scope**: metadata. It declares `depends ['sale', 'l10n_kr']` and `auto_install True`; no dependency is declared here because no package is imported. |

No tier is declared in `.dependency-cruiser.cjs`: the package imports no
other addon package.

## Verified versus unknown

**Verified** by `packages/addon-l10n-kr-sale/tests/` (18 tests in two files):

- the compute returns the partner default for `KR`, `null` for an unset
  default, `null` for another or missing country code, `null` for a
  non-exact country value (`kr`, ` KR`), and passes an unknown value
  through unvalidated;
- the grouping keys append the field after the sale keys, also to an empty
  list, without mutating the input and without deduplication;
- the invoice values carry the proof of issuance for a KR company, write
  `null` when the order has none, overwrite an existing key, stay unchanged
  for a non-KR or missing company country, keep an existing key there, and
  never mutate the input.

**Unknown**:

- Multi-record behavior: Odoo loops over a recordset; here one order is one
  call and the caller loops.
- The stored-compute dependency graph (`partner_id.commercial_partner_id`,
  `country_code`) and its invalidation.
- ORM selection validation, translated labels, and what Odoo stores for an
  empty string (the port passes it through like any other value).
- `init_storage=lambda model: None` and the field's storage flags.
- The sale `_create_invoices` grouping, sorting and merging that consume the
  grouping keys (`sale/models/sale_order.py:2036-2135`); only the key list is
  ported.
- The `account.move` side of the propagation: `l10n_kr`'s move compute and
  the write guard (`l10n_kr/models/account_move.py:10-42`) belong to the
  parent localization. `addon-l10n-kr` is not on this branch.

## Intentional differences

- `null` represents Odoo's `False` value, as in the other localizations.
- `krSalePrepareInvoiceValues` returns a new object and leaves the input
  untouched; Odoo mutates the dict returned by `super()`. The resulting
  values are the same.
- The selection list is not redefined, so an invalid value is not rejected by
  the pure function (the Odoo ORM selection field rejects it).

## Evidence

- `odoo-old/addons/l10n_kr_sale/__manifest__.py`,
  `models/sale_order.py`, `views/sale_order_views.xml`, `i18n/`
- `odoo-old/addons/l10n_kr/models/res_partner.py:4-20`,
  `models/account_move.py:10-42`
- `odoo-old/addons/sale/models/sale_order.py:436-438`, `1840-1893`,
  `1938-1948`, `2036-2135`
- `packages/addon-l10n-kr-sale/tests/issuance.test.ts`,
  `tests/invoice.test.ts`
