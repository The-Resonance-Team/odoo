# Taiwan ECPay e-invoicing sale (l10n_tw_edi_ecpay_sale)

`packages/addon-l10n-tw-edi-ecpay-sale` ports the pure, DB-free behavior of
Odoo 20's ECPay e-invoice bridge for Sales. Its public entry point is
`packages/addon-l10n-tw-edi-ecpay-sale/index.ts`; every implementation file in
`lib/` stays private. Functions take plain values: no recordset, ORM,
database, HTTP session or access rule is involved. Odoo's `False` values are
kept as `false` in the invoice values so the written payload is the same.

Status is per item, not general parity. **Ported** means the rewrite decides
what the Odoo method decides; **Gap** means a known difference; **Out of
scope** means the ORM, storage or UI part is not ported.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_tw_edi_ecpay_sale/` and
`addons/l10n_tw_edi_ecpay/`).

## Method mapping

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sale.order` ECPay fields (`l10n_tw_edi_is_print`, `l10n_tw_edi_love_code`, `l10n_tw_edi_carrier_type`, `l10n_tw_edi_carrier_number`, `l10n_tw_edi_carrier_number_2`, `l10n_tw_edi_so_ecpay_tab_invisible`) | `models/sale_order.py:9-56` | - | **Out of scope**: storage, selection labels, help texts, `copy=False`, compute/store wiring. The selection values are consumed as the stored strings `"1"`..`"5"`. |
| `_compute_is_print` | `models/sale_order.py:58-62` | `computeSaleOrderIsPrint` | **Ported, verified**: a love code, or a partner VAT with carrier type in `[1, 2]`, assigns `False`; otherwise nothing is assigned (`undefined`). The string-versus-integer comparison is kept exactly. |
| `_compute_love_code` | `models/sale_order.py:64-68` | `computeSaleOrderLoveCode` | **Ported, verified**: a print flag, carrier type or partner VAT assigns `False`; otherwise `undefined`. |
| `_compute_carrier_info` | `models/sale_order.py:70-76` | `computeSaleOrderCarrierInfo` | **Ported, verified**: a print flag or love code assigns `False` to the carrier type and both numbers; otherwise `undefined`. |
| `_compute_l10n_tw_edi_so_ecpay_tab_invisible` | `models/sale_order.py:78-82` | `computeEcpayTabInvisible` | **Ported, verified**: hidden for a company partner, for a non-TW company and for a TW company without complete ECPay credentials; visible only for a non-company partner of a TW ECPay company. `partner_id.commercial_partner_id` is resolved by the caller. |
| `_prepare_invoice` | `models/sale_order.py:84-96` | `prepareEcpayInvoice` | **Ported, verified**: for a TW ECPay-enabled company the five ECPay values (empty ones included) are merged into the invoice values, otherwise the base is returned untouched. `super()` is the caller's base dict. |
| `_is_ecpay_enabled` (the guard both methods call) | `l10n_tw_edi_ecpay/models/res_company.py:14-17` | `isTwEcpayEnabled` | **Ported**: the country test is `isTwEcpayEnabled`'s; the credential decision is the parent package's `isEcpayEnabled` (imported from `@odoo/addon-l10n-tw-edi-ecpay`). `sudo()` and the recordset are the caller's. |
| View: ECPay tab, field visibility and required expressions | `views/sale_order_views.xml:8-31` | - | **Out of scope**: views. |
| Manifest (`depends`, `auto_install`, `data`) | `__manifest__.py:5-22` | - | **Out of scope**: module installation and XML loading. |
| Translations | `i18n/` | - | **Out of scope**: i18n. |
| Odoo test `test_01_so_data_forward_to_invoice` | `tests/test_edi_sale_order.py:14-40` | `tests/invoice.test.ts` | **Ported as expectations**: the five asserted invoice values are transcribed; the ORM setup (partner, product, order confirmation, move creation) is not modeled. |

## Known gaps and differences

- Multi-record iteration: Odoo computes loop over a recordset; each function
  here decides one sale order and the caller loops.
- Odoo's computes leave the stored value alone when their condition is false
  (`store=True`, `readonly=False`); the rewrite expresses that as
  `undefined`, the assigned value otherwise. The caller applies the result.
- `prepareEcpayInvoice` returns a merged copy; Odoo's `res.update` mutates
  and returns the `super()` dict. The written values are identical.
- `computeSaleOrderIsPrint` keeps Odoo's comparison of the selection string
  with the integers `[1, 2]`, which never matches a stored `"1"` or `"2"`.
- The commercial partner resolution (`partner_id.commercial_partner_id`) and
  the company record are plain inputs; access rules and `sudo()` are not
  modeled.
- The view's visibility/required expressions are not evaluated here, even
  though they mirror the computes.

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-tw-edi-ecpay-sale/tests/`:

- `test_01`: a sale order with print `true`, love code `ABC123`, carrier
  type `"2"` and both carrier numbers produces the same five values on the
  invoice.
- Every branch of the three carrier computes, including the
  string-versus-integer comparison and the no-change cases.
- The tab visibility truth table: company partner, non-TW company, incomplete
  credentials and the visible case.
- The invoice gate: non-TW and incomplete-credential companies leave the base
  dict untouched, empty values are written when enabled, and the base object
  is not mutated.

Unknown or not claimed:

- ORM storage, `@api.depends` wiring, stored recomputation order, access
  rules and company context.
- Invoice creation from a sale order and the final `account.move` write.
- The rendered view and translations.

## Registration

The package is a Bun workspace member (`packages/*`). It imports the parent
addon package `@odoo/addon-l10n-tw-edi-ecpay` through its root entry, so
`.dependency-cruiser.cjs` declares `addon-l10n-tw-edi-ecpay` in tier 4 and
`addon-l10n-tw-edi-ecpay-sale` in tier 5.

## Evidence

- `packages/addon-l10n-tw-edi-ecpay-sale/tests/`: 3 files, 17 tests, 30 expects.
- `bun check` in the package: no type errors.
- `bun test` in the package: all tests pass.
- `bun fmt --check .` and `bun lint .` in the package: clean.
- `depcruise packages`: no dependency violations.
