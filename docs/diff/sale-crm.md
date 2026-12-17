# Sale CRM behavior

Pure `sale_crm` behavior lives in `packages/addon-sale-crm/lib/` and is
exported from `@odoo/addon-sale-crm`. The functions take plain values: no ORM,
recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/sale_crm/models/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Scope

The sale-side bridge of `crm.lead` and `crm.team`, and the sale order context
filter of `sale.order`. Views, data, reports, controllers, wizards, mail and
ORM/DML are out of scope. Currency conversion is `@odoo/pkg-currency`'s
`convert`; the sale order amounts are `@odoo/addon-sale`'s
`computeSaleOrderAmounts` output; the crm team base name is
`@odoo/addon-crm`'s `computeDashboardButtonName`.

## crm_lead.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Sale data | `_compute_sale_data` (`:15-27`) | `computeLeadSaleData` in `lib/crm-lead.ts` | **Ported**: the confirmed orders are summed after conversion to the lead company currency (or the current company's), and the quotation and confirmed counts are taken from the state domains. Gaps: the rate rows, root company, conversion day (`date_order`) and rounding are caller inputs; the ORM aggregate and the field assignment are the caller's. Evidence: `tests/crm-lead.test.ts`, 4 tests, after `test_sale_crm_revenue` (`tests/test_sale_crm.py:10-63`). |
| Quotation view domain | `_get_action_view_sale_quotation_domain` (`:68-69`) | `isActionViewSaleQuotationState` in `lib/crm-lead.ts` | **Ported**: draft, sent or cancelled. The domain is modelled as a predicate. Evidence: `tests/crm-lead.test.ts`, 1 test. |
| Lead quotation domain | `_get_lead_quotation_domain` (`:71-72`) | `isLeadQuotationState` in `lib/crm-lead.ts` | **Ported**: draft or sent. Evidence: `tests/crm-lead.test.ts`, 1 test. |
| Lead sale order domain | `_get_lead_sale_order_domain` (`:74-75`) | `isLeadSaleOrderState` in `lib/crm-lead.ts` | **Ported**: anything but draft, sent or cancelled; a false state is Odoo's NULL, which a SQL `NOT IN` excludes. Evidence: `tests/crm-lead.test.ts`, 2 tests. |
| Quotation context | `_prepare_opportunity_quotation_context` (`:77-96`) | `computeOpportunityQuotationContext` in `lib/crm-lead.ts` | **Ported**: the shared partner, UTM values, origin, company fallback, tag command, and the conditional team and salesman. Gaps: the referenced records' ids are caller inputs; `utm_reference` is encoded as "model,id"; translation is not ported. Evidence: `tests/crm-lead.test.ts`, 2 tests. |
| New quotation action | `action_sale_quotations_new` (`:29-33`) | `computeQuotationAction` in `lib/crm-lead.ts` | **Ported**: without a partner the partner action is returned, otherwise the new-quotation action (as xmlids). The action record itself is a data lookup, out of scope. Evidence: `tests/crm-lead.test.ts`, 1 test. |
| New quotation action context | `action_new_quotation` (`:35-39`) | none | **Out of scope**: the action data lookup and the context dict mutation (`search_default_opportunity_id`); the context content is ported as `computeOpportunityQuotationContext`. |
| Quotation and order view actions | `action_view_sale_quotation` (`:41-51`), `action_view_sale_order` (`:53-66`) | `selectSingleActionResId` in `lib/crm-lead.ts` | **Partial**: the single-record form view and `res_id` decision is ported. **Out of scope**: the action data record, context keys and the `Domain.AND` assembly (ORM and data). Evidence: `tests/crm-lead.test.ts`, 1 test. |
| Merge fields | `_merge_get_fields_specific` (`:98-102`) | `computeMergeOrderCommands` in `lib/crm-lead.ts` | **Ported** for the `order_ids` command: one `(4, id)` per order. The merge machinery is out of scope. Evidence: `tests/crm-lead.test.ts`, 1 test, after `test_merge_method_dependencies` (`tests/test_crm_lead_merge.py:76-104`). |
| Expected revenue update | `_update_revenues_from_so` (`:104-111`) | `computeRevenueUpdate` in `lib/crm-lead.ts` | **Ported**: the revenue rises to the order untaxed total only when it is higher and the order currency is the lead company's. Gaps: the write and the tracked message are the caller's. Evidence: `tests/crm-lead.test.ts`, 4 tests, after `test_sale_crm_revenue` (`tests/test_sale_crm.py:10-63`). |

## crm_team.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Dashboard button name | `_compute_dashboard_button_name` (`:9-13`) | `computeSaleTeamDashboardButtonName` in `lib/crm-team.ts` | **Ported**: in the Sales app an opportunity team shows "Sales Analysis", otherwise the `addon-crm` result is kept. Evidence: `tests/crm-team.test.ts`, 3 tests. |
| Primary channel button | `action_primary_channel_button` (`:15-18`) | `selectSaleTeamPrimaryChannelAction` in `lib/crm-team.ts` | **Ported**: the sale analysis action in the Sales app for opportunity teams, otherwise `null` (the caller keeps the crm action). Evidence: `tests/crm-team.test.ts`, 2 tests. |

## sale_order.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Confirmation context | `action_confirm` (`:14-18`) | `getSaleOrderConfirmContext` in `lib/sale-order.ts` | **Partial**: the `default_tag_ids` filter is ported. **Out of scope**: the confirmation itself and the opportunity revenue loop (the decision is `computeRevenueUpdate`). Evidence: `tests/sale-order.test.ts`, 2 tests. |

## Unknown

- No runtime differential against Odoo was run: expected values come from the
  pinned source.
- The currency rates, the root company per order and the lead company currency
  are caller inputs; a wrong rate row silently changes the sale amount.
- The SQL semantics of a NULL `state` in the three domains are modelled as
  "excluded"; no Odoo test covers a sale order without a state.
- Translations are not ported: all strings are English.
- Multi-record side effects (tracked messages, cache, activities) are not
  modelled.

## Intentional differences

- Odoo's empty recordset and `False` are `null`; record ids are `bigint`.
- `default_tag_ids` keeps Odoo's `(6, 0, ids)` command shape inside a list.
- The context helpers return new objects and never mutate their inputs.
- Domains are modelled as predicates (`is*State`) instead of domain lists.
