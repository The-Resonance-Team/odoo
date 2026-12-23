# Argentina Point of Sale localization behavior

`packages/addon-l10n-ar-pos` ports the pure behavior of Odoo 20's
`l10n_ar_pos` addon (Odoo 20 @ 67611077d3ee): the POS field and model
mapping, the anonymous final consumer (`l10n_ar.par_cfa`) defaults and
protection, the AFIP responsibility default, the frontend partner and
invoicing decisions, and the ticket-validation layout. The public entry point
is `packages/addon-l10n-ar-pos/index.ts`; every module in `lib/` is private.

The addon extends `pos.config`, `pos.session`, `res.partner` and
`l10n_ar.afip.responsibility.type`, and patches the Point of Sale frontend. It
depends on `l10n_ar` and `point_of_sale`; neither is ported in this repository,
so the base answers the patches extend are inputs. No database or UI behavior
is claimed.

## Method mapping

Status is per method, not general parity. "Verified" means the listed cases
are checked against the Odoo method's behavior; "Unknown" means no evidence.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `pos.config.get_limited_partners_loading` | `models/pos_config.py:7-11` | `limitedPartnerRows` | **Ported, verified** for an absent consumer, an already loaded `(id,)` row, a wider row holding the id (Odoo compares tuples, so it appends), an empty list and a non-mutated input. The SQL query and its 100-partner limit are out of scope. |
| `pos.config._load_pos_data_read` | `models/pos_config.py:13-18` | `posDataRead` | **Ported, verified** for an Argentine company with records (first record only), an already present key (overwritten), no records, another country and an unset country; the input is not mutated. The RPC read and the ORM are out of scope. |
| `pos.session._load_pos_data_models` | `models/pos_session.py:8-13` | `posDataModels` | **Ported, verified** for AR (append), an existing entry (Odoo appends unconditionally, so it is duplicated), another country and an unset country. `self.env.company` is passed as the country code. |
| `res.partner._ar_unlink_except_master_data` | `models/res_partner.py:9-14` | `arUnlinkErrorMessage` | **Ported, verified** for the protected id alone, among several ids, no match and an empty list. The `ondelete` trigger, the xmlid resolution and raising `UserError` are out of scope; the message is returned. |
| `res.partner._load_pos_data_fields` | `models/res_partner.py:16-21` | `posDataFields` | **Ported, verified** for AR, another country and an unset country, with a non-mutated input. |
| `l10n_ar.afip.responsibility.type._load_pos_data_fields` | `models/l10n_ar_afip_responsibility_type.py:10-12` | `afipResponsibilityFields` | **Ported, verified**: only `name`, a fresh list per call. The `pos.load.mixin` and the model registry are out of scope. |
| `PosOrder.isArgentineanCompany` | `static/src/app/models/pos_order.js:5-7` | `isArgentineanCompany` | **Ported, verified** for `AR`, another code, lowercase `ar`, null and undefined (optional chaining). |
| `PosStore.isArgentineanCompany` | `static/src/app/services/pos_store.js:14-16` | `isArgentineanCompany` | **Ported, verified** by the same cases; both Odoo methods share one entry point. |
| `PosStore.processServerData` | `static/src/app/services/pos_store.js:6-13` | `defaultAfipResponsibility` | **Ported, verified** for the first loaded record, an empty model (`getFirst()` undefined) and a non-AR POS (the key is left unset). The RPC loading and the POS model registry are out of scope. |
| `PosStore.getDefaultPartnerId` | `static/src/app/services/pos_store.js:17-22` | `defaultPartnerId` | **Ported, verified** for an Argentine POS and another POS with and without a base partner. The base implementation's answer is an input. |
| `PaymentScreen.onMounted` | `static/src/app/screens/payment_screen/payment_screen.js:5-10` | `shouldSetToInvoice` | **Ported, verified** for AR (true) and another POS (the base behavior, false). The screen and the `setToInvoice` write are out of scope. |
| `ProductScreen.setup` onMounted | `static/src/app/screens/product_screen/product_screen.js:9-13` | `orderPartnerId` | **Ported, verified** for an AR order with no partner (null and undefined), an existing partner and another POS. The assignment itself is out of scope. |
| `TicketScreen.setPartnerToRefundOrder` | `static/src/app/screens/ticket_screen/ticket_screen.js:4-18` | `refundOrderPartnerId` | **Ported, verified** for another POS (delegate to super), an empty destination, a destination holding the anonymous final consumer, a destination with another partner and no refund partner. The order records are plain values here. |
| `ticket_validation_screen` template | `views/templates.xml:4-29` | `ticketValidationLayout`, `INVOICE_UNAVAILABLE_MESSAGE`, `SIGN_IN_HINT_MESSAGE` | **Ported, verified** for AR with and without a single invoice, another country and an unset country. QWeb rendering, the portal controller and the access token are out of scope; translations return the English source strings. |
| partner POS form view | `views/res_partner_views.xml:7-10` | `showAfipResponsibilityField` | **Ported, verified** for AR, AR among other codes, another country, an empty string and the substring quirk (`MAR` contains `AR`, because `fiscal_country_codes` is a comma-joined Char). Rendering the view is out of scope. |
| `l10n_ar.par_cfa` xmlid resolution | data of the `l10n_ar` dependency | id inputs | **Gap**: resolving the xmlid needs the data registry; every function takes the resolved id. |
| CUIT / AFIP identification helpers | `l10n_ar/tools/partner_identifiers.py`, `l10n_ar/models/res_partner.py:49-77` | none | **Out of scope**: they belong to the `l10n_ar` dependency, not to `l10n_ar_pos`, which only has the POS load the partner's `vat`, `additional_identifiers` and responsibility type (`tests/test_ar_pos.py:9`). No CUIT decision exists in this addon. |
| tax computation | none in this addon | none | **Absent**: `l10n_ar_pos` defines no tax compute; `shouldSetToInvoice` is its only fiscal decision (an AR order is always invoiced). Taxes stay in `l10n_ar`/`account`. |
| manifest data, assets, views and i18n | `__manifest__.py`, `views/`, `i18n/` | none | **Out of scope**: data loading, assets and translations. The view decisions are ported above. |
| Python tests | `tests/test_ar_pos.py`, `tests/test_pos_ar.py` | none | **Out of scope**: they are browser tours over the POS HTTP stack; their pure expectations are transcribed into this package's tests. |

## Verified versus unknown

Verified by the tests under `packages/addon-l10n-ar-pos/tests/`: every case
listed in the mapping table, including the tuple comparison of the partner
rows, the unconditional model append, the first-record-only read mapping,
the protected partner message, the AFIP field and responsibility defaults,
each frontend delegation branch, the ticket layout flags and the substring
visibility of the AFIP responsibility field.

Unknown or not implemented:

- ORM compute/store wiring, the `ondelete` trigger, xmlid resolution and
  translations (the English source strings are returned).
- The Point of Sale frontend itself: screens, patches, tours, the
  `setToInvoice`/`setPartner` writes and the patch order against other
  localizations.
- `fiscal_country_codes` values other than the tested strings; the substring
  semantics are Odoo's.
- Multi-record iteration: Odoo loops over recordsets, while each function
  decides one record or one list.

Evidence: `odoo-old/addons/l10n_ar_pos/models/pos_config.py`,
`models/pos_session.py`, `models/res_partner.py`,
`models/l10n_ar_afip_responsibility_type.py`, `views/templates.xml`,
`views/res_partner_views.xml`, `static/src/app/`, `tests/`, and the tests
under `packages/addon-l10n-ar-pos/tests/`.

## Checks

- `bun check` (in the package): no type errors in 15 files (the entry point, 8 lib modules and 6 test files).
- `bun test` (in the package): 46 tests across 6 files, all passing (61 expect calls).