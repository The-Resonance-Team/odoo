// Public entry point: pure port of Odoo 20 event_crm_sale behavior. The addon
// has one Python method: an override of event.registration._get_lead_grouping
// that groups registrations by sale order and matches the existing leads of
// each group. Implementation lives in lib/ and is private
// (packages/README.md). The ORM searches and writes, mail, UTM and views are
// not ported; docs/diff/event-crm-sale.md maps the method.

export type {
  LeadGroupingEntry,
  LeadGroupingInput,
  LeadGroupKey,
  RelatedLead,
  SaleOrderRegistration,
} from './lib/lead-grouping';
export { getLeadGroupingWithSaleOrders, registrationSaleOrderIds } from './lib/lead-grouping';
