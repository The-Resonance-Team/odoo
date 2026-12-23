# Peru POS localization behavior

`packages/addon-l10n-pe-pos` ports the pure, database-free behavior of Odoo
20's `l10n_pe_pos` addon. The public entry point is
`packages/addon-l10n-pe-pos/index.ts`; implementation stays private under
`lib/` (`packages/README.md`). The functions take plain values: recordsets,
ORM fields, browser services, assets, QWeb views and translations stay with
the caller.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` under `addons/l10n_pe_pos` unless stated otherwise.
"Verified" means the listed cases are asserted by the package's unit tests
against behavior derived from the cited source; it is not a differential
claim.

## Method mapping

Status is per method, not general parity.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PosConfig.get_limited_partners_loading` | `models/pos_config.py:7-11` | `limitedPartnersLoading` | **Ported, verified**: an empty list, existing partners, an id already present as a one-tuple, and a longer tuple containing the id (Python tuple equality, so it does not match). `offset` only affects the base load and is not modelled; Odoo mutates the list returned by `super()`, the port returns a new list. Evidence: `tests/pos-config.test.ts`. |
| `PosConfig._load_pos_data_read` | `models/pos_config.py:13-18` | `applyConsumidorFinalToPosDataRead` | **Ported, verified**: for a PE company the id is added to the first record only; another country and an empty record list are unchanged. Odoo mutates `read_records[0]` in place, the port returns a new list and leaves the input untouched. Evidence: `tests/pos-config.test.ts`. |
| `PosSession._load_pos_data_models` | `models/pos_session.py:8-13` | `posDataModels` | **Ported, verified**: the two city models are appended for PE and nothing is appended otherwise, including Odoo's `+=` with no dedupe. Evidence: `tests/pos-data.test.ts`. |
| `ResPartner._pe_unlink_except_master_data` | `models/res_partner.py:9-18` | `consumidorFinalUnlinkError` | **Ported as a decision, verified**: returns the exact `UserError` message when the anonymous final consumer is among the deleted ids, null otherwise. The `@api.ondelete` trigger and the ORM unlink are out of scope. Evidence: `tests/partner.test.ts`. |
| `ResPartner._load_pos_data_fields` | `models/res_partner.py:20-25` | `partnerPosDataFields` | **Ported, verified**: `city_id` and `l10n_pe_district` are appended for PE only. Evidence: `tests/pos-data.test.ts`. |
| `ResCity._load_pos_data_fields` | `models/res_city.py:9-11` | `RES_CITY_POS_DATA_FIELDS` | **Ported, verified** as the fixed field list. Evidence: `tests/pos-data.test.ts`. |
| `L10n_PeResCityDistrict._load_pos_data_fields` | `models/l10n_pe_res_city_district.py:12-14` | `CITY_DISTRICT_POS_DATA_FIELDS` | **Ported, verified** as the fixed field list. The related `country_id`/`state_id` fields (lines 9-10) are storage, not ported. Evidence: `tests/pos-data.test.ts`. |
| `PosOrderReceipt.order_receipt_generate_data` | `receipt/pos_order_receipt.py:8-16` | `applyReceiptIdentifier` | **Ported in part, verified**: the PE/partner guard, the VAT replacement and the optional label reproduce the Odoo test values (`tests/test_pe_pos.py:42-44`: label `DNI`, VAT `70025425`). The preferred-identifier selection is a **Gap** (see below); `str(label)` translation is not modelled, the caller passes the resolved label. Evidence: `tests/receipt.test.ts`. |
| `PosStore.isPeruvianCompany` | `static/src/app/services/pos_store.js:13-15` | `isPeruvianCompany` | **Ported, verified**: the company country code is PE, with missing company/country values read as false. Evidence: `tests/pos-store.test.ts`. |
| `PosStore.getDefaultPartnerId` | `pos_store.js:16-21` | `defaultPartnerId` | **Ported, verified**: in Peru the anonymous final consumer id is returned (even when undefined), otherwise the base value. Evidence: `tests/pos-store.test.ts`. |
| `PosStore.processServerData` | `pos_store.js:6-12` | `peruvianCityData` | **Ported as assignment values, verified**: for PE it returns the two city model entries from the server data, otherwise no properties. The store state and the async load are not modelled. Evidence: `tests/pos-store.test.ts`. |
| `OrderPaymentValidation.isOrderValid` | `static/src/app/utils/order_payment_validation.js:7-25` | `validateOrder` | **Ported as a decision, verified**: outside Peru the base result stands; in Peru a partner without VAT is refused with `editPartner` and the alert dialog, a missing partner is allowed and an already invalid order never opens the dialog. `_t` is not modelled (English source strings are returned). Evidence: `tests/order-validation.test.ts`. |
| `GeneratePrinterData.generateReceiptData` | `static/src/app/utils/printer/generate_printer_data.js:5-28` | `selectReceiptIdentifier`, `applyReceiptIdentifierFromMetadata` | **Ported, verified**: VAT is treated as `PE_RUC` and unshifted, identifiers order by metadata sequence (missing is 100), ties keep insertion order like the stable sort, an empty winning value does not fall back to the next identifier, the label is optional and both guards keep the data. Translated metadata labels are already resolved strings in the POS data. Evidence: `tests/printer.test.ts`. |
| `PaymentScreen.onMounted` | `static/src/overrides/components/paymentt_screen/payment_screen.js:5-10` | `shouldForceInvoice` | **Ported as a decision, verified**: a Peruvian company forces the invoice. The `setToInvoice(true)` call on the order is not performed. Evidence: `tests/screens.test.ts`. |
| `TicketScreen.setPartnerToRefundOrder` | `static/src/overrides/components/ticket_screen/ticket_screen.js:4-16` | `refundPartnerAction` | **Ported as a decision, verified**: outside Peru the base method runs; in Peru the partner is set when the destination has none or only the anonymous final consumer, and nothing happens otherwise. The `super` call and the `setPartner` assignment are not performed. Evidence: `tests/screens.test.ts`. |

## Gaps

- **Preferred legal-entity identifier selection.**
  `order_receipt_generate_data` calls
  `_get_preferred_legal_entity_identifier_vals`
  (`odoo/addons/base/models/res_partner.py:1806-1820`, over
  `_get_all_identifiers` `:1725-1739` and
  `_pick_preferred_identifier` `:1649-1672`). That base helper is not
  ported; [Base partner](base-partner.md) already records it as unknown, and
  the receipt port takes its result as an argument. The category priority
  table and the l10n_pe identifier metadata
  (`l10n_pe/tools/partner_identifiers.py`) are therefore not duplicated here.
- **Metadata and translation.** Odoo labels are lazy translations resolved at
  render time; the port takes and returns plain strings. The identifier
  metadata schema (category, countries, sequence, validation) belongs to
  base and `l10n_pe`, not to this addon.

## Out of scope

- ORM model registration and loading: `_name`/`_inherit` declarations,
  `pos.load.mixin`, related fields, the unlink trigger, recordsets and the
  server-to-POS data transport.
- Data files: `data/res_partner_data.xml` creates the `partner_pe_cf`
  master record (name and `PE_DNI` identifier). Its runtime loading is not
  ported; the unlink guard takes the id and display name as values.
- Views: `views/templates.xml` (hiding "Get my Invoice", the partner form
  and its info block for Peru, the sign-in link, the identification preview
  and warning) and `views/res_partner_views.xml` (district field in the POS
  partner form).
- Assets registration (`__manifest__.py`), the browser POS service patches,
  dialogs, store state and the actual UI.
- Translations (`i18n/`): English source strings are returned.
