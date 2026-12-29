# mass_mailing_sale

The pure `mass_mailing_sale` behavior lives in
`packages/addon-mass-mailing-sale/lib/` and is exported from
`@odoo/addon-mass-mailing-sale`. ORM wiring, SQL execution, views, assets,
controllers and translations are not ported; `docs/diff/mass_mailing_sale.md`
maps every method to ported, gap or out of scope. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`.

"Verified against source" means the unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Scope

`addons/mass_mailing_sale/models/mailing_mailing.py` (103 lines),
`models/sale_order.py` (8 lines), `models/utm.py` (9 lines) and
`static/src/builder/options/product_snapshot_snippet_info.js` (23 lines). The
mailing model storage, account move queries, views and assets are out of scope.

## Method mapping

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Sale order mailing enabled | `SaleOrder._mailing_enabled` (`models/sale_order.py:7`) | `isSaleOrderMailingEnabled` / `SALE_ORDER_MAILING_ENABLED` | Ported, verified. Evidence: `tests/port.test.ts`. |
| Sale order mailing default domain | `SaleOrder._mailing_get_default_domain` (`:8-9`) | `getSaleOrderMailingDefaultDomain` / `SALE_ORDER_MAILING_DEFAULT_DOMAIN` | Ported, verified. Evidence: `tests/port.test.ts`. |
| UTM winner selection additions | `UtmCampaign.ab_testing_winner_selection` (`models/utm.py:6-9`) | `MASS_MAILING_SALE_AB_TESTING_WINNER_SELECTION_ADD`, `AB_TESTING_WINNER_SELECTION` | Ported, verified. Evidence: `tests/port.test.ts`. |
| UTM reference key | `f'{mailing._name},{mailing.id}'` (`models/mailing_mailing.py:21,23,39`) | `utmReference` | Ported, verified. Evidence: `tests/port.test.ts`. |
| Currency id compute | `_compute_currency_id` (`:16-19`) | `computeCurrencyId` | Ported, verified. Evidence: `tests/port.test.ts`. |
| Sale quotation count compute | `_compute_sale_quotation_count` (`:19-26`) | `computeSaleQuotationCount`, `countSaleQuotations` | Ported for the decision: orders with `state != 'cancel'` and a matching `utm_reference` are counted; the `_read_group` stays with the caller. Evidence: `tests/port.test.ts`. |
| Sale invoiced amount compute | `_compute_sale_invoiced_amount` (`:28-46`) | `computeSaleInvoicedAmount`, `isInvoicedMove`, `selectRateBefore`, `effectiveRateForMove` | Ported for the decision: qualifying move types/states, `amount_total_signed * coalesce(rate, 1)`, grouped by `utm_reference`; the SQL execution and rate rows stay with the caller. Evidence: `tests/port.test.ts`. |
| Quotations redirect action | `action_redirect_to_quotations` (`:48-66`) | `planQuotationsAction` | Ported, verified. Evidence: `tests/port.test.ts`. |
| Invoiced redirect action | `action_redirect_to_invoiced` (`:68-85`) | `planInvoicedAction` | Ported, verified. Evidence: `tests/port.test.ts`. |
| Statistics email values | `_prepare_statistics_email_values` (`:87-103`) | `prepareStatisticsEmailValues` | Ported, verified. Evidence: `tests/port.test.ts`. |
| Product snapshot snippet info | `productSnapshotSnippetInfo` (`product_snapshot_snippet_info.js`) | `PRODUCT_SNAPSHOT_SNIPPET_INFO`, `getSnippetName`, `PRODUCT_SNAPSHOT_FIELDS` | Ported for the field list and snippet name mapping; `additionalRenderingContext` returns plain values and monetary formatting stays with the caller. Evidence: `tests/port.test.ts`. |
| Decimalized amount helper | `tools.misc.format_decimalized_amount` (`misc.py:1588-1604`) | `formatDecimalizedAmount`, `formatDecimalizedNumber` | Ported, verified. Evidence: `tests/port.test.ts`. |

## Gaps

- `mailing.mailing` storage fields `sale_quotation_count`, `sale_invoiced_amount` and `currency_id` are not ported (storage).
- `account.move` search and the `res_currency_rate` lateral join of `_compute_sale_invoiced_amount` stay with the caller; the port exposes the filtering/grouping decision and rate selection helper.
- `action_redirect_to_invoiced` searches `account.move` in Odoo; the port takes the resulting move ids as input.
- Translations (`_`) and `Markup` rendering are not ported; English source strings are returned.
- `formatMonetary` in the product snapshot snippet is not ported; `additionalRenderingContext` returns the raw `list_price`.
