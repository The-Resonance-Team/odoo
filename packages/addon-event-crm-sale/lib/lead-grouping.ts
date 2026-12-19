// Pure port of event_crm_sale's lead grouping override.
// Source: odoo-old/addons/event_crm_sale/models/event_registration.py (pinned
// 67611077d3ee): _get_lead_grouping :12-49. The event part is the base
// method, ported by addon-event-crm's getLeadGrouping; this module adds the
// sale-order groups and the existing-lead matching on top of it.
// The two searches (:24-30) stay in the caller: their results are inputs.

import {
  getLeadGrouping,
  sortedById,
  type GroupingRegistration,
  type RuleRegistrations,
} from '@odoo/addon-event-crm';

/** A registration with event_sale's `sale_order_id` link. */
export interface SaleOrderRegistration extends GroupingRegistration {
  /** `sale_order_id.id`; null when unset. */
  readonly saleOrderId: bigint | null;
}

/**
 * Odoo's group key: `(create_date, event)` for the event groups of the base
 * method (:19-20) and a `sale.order` for the sale-order groups (:36-38).
 */
export type LeadGroupKey =
  | { readonly kind: 'event'; readonly createDate: string | null; readonly eventId: bigint }
  | { readonly kind: 'sale_order'; readonly saleOrderId: bigint };

/**
 * One `(existing_lead, group_key, registrations)` tuple of the result
 * (:41-47). The base method never finds an existing lead; a sale-order group
 * can, when a lead already covers the same rule and sale order (:44).
 */
export interface LeadGroupingEntry<R> {
  /** Odoo's `leads` recordset as ids: leads to update instead of creating one. */
  readonly existingLeadIds: readonly bigint[];
  readonly groupKey: LeadGroupKey;
  readonly registrations: readonly R[];
}

/** A `crm.lead` returned by the search of :27-30. */
export interface RelatedLead {
  readonly id: bigint;
  readonly eventLeadRuleId: bigint;
  /**
   * `registration_ids.sale_order_id` as ids: distinct sale order ids in
   * registration order, unset links dropped (see `registrationSaleOrderIds`).
   * Odoo compares that recordset to the singleton sale order (:44).
   */
  readonly saleOrderIds: readonly bigint[];
}

/**
 * The ids of `registration_ids.sale_order_id` (:44). A recordset union keeps
 * the first occurrence and drops the unset many2one values; a registration
 * missing from the map counts as unset.
 */
export function registrationSaleOrderIds(
  registrationIds: readonly bigint[],
  saleOrderByRegistrationId: ReadonlyMap<bigint, bigint | null>,
): bigint[] {
  const saleOrderIds: bigint[] = [];
  for (const registrationId of registrationIds) {
    const saleOrderId = saleOrderByRegistrationId.get(registrationId) ?? null;
    if (saleOrderId !== null && !saleOrderIds.includes(saleOrderId)) {
      saleOrderIds.push(saleOrderId);
    }
  }
  return saleOrderIds;
}

/**
 * Odoo's `lead.registration_ids.sale_order_id == sale_order` (:44): recordset
 * equality compares the id lists, so the lead must target exactly this one
 * sale order.
 */
function leadTargetsSaleOrder(lead: RelatedLead, saleOrderId: bigint): boolean {
  return lead.saleOrderIds.length === 1 && lead.saleOrderIds[0] === saleOrderId;
}

export interface LeadGroupingInput<R extends SaleOrderRegistration> {
  /** `self`, the registrations the rules run on (a recordset: ids are unique). */
  readonly registrations: readonly R[];
  readonly rules: readonly { readonly id: bigint }[];
  /** `rule_to_new_regs`, Odoo's dict keyed by rule. */
  readonly ruleToNewRegs: readonly RuleRegistrations<R>[];
  /** The `crm.lead` search result of :27-30, in search order. */
  readonly relatedLeads: readonly RelatedLead[];
}

/**
 * `_get_lead_grouping` (event_registration.py:12-49): registrations without a
 * sale order keep the base event/create-date grouping (:19-20); registrations
 * with one are grouped by sale order per rule, in first-seen order, and each
 * group collects the existing leads of the rule that already target that
 * sale order (:32-47).
 */
export function getLeadGroupingWithSaleOrders<R extends SaleOrderRegistration>(
  input: LeadGroupingInput<R>,
): Map<bigint, readonly LeadGroupingEntry<R>[]> {
  const saleOrderRegistrations = input.registrations.filter(
    (registration) => registration.saleOrderId !== null,
  );
  const baseGrouping = getLeadGrouping(
    input.registrations.filter((registration) => registration.saleOrderId === null),
    input.rules,
    input.ruleToNewRegs,
  );

  const grouping = new Map<bigint, LeadGroupingEntry<R>[]>();
  for (const [ruleId, groups] of baseGrouping) {
    grouping.set(
      ruleId,
      groups.map((group) => ({
        existingLeadIds: [],
        groupKey: { kind: 'event', createDate: group.createDate, eventId: group.eventId },
        registrations: group.registrations,
      })),
    );
  }
  if (saleOrderRegistrations.length === 0) {
    return grouping;
  }

  const registrationsByRule = new Map(
    input.ruleToNewRegs.map((entry) => [entry.ruleId, entry.registrations]),
  );
  for (const rule of input.rules) {
    // for each group (sale_order), find its linked registrations (:35-38)
    const registrationsBySaleOrder = new Map<bigint, R[]>();
    for (const registration of registrationsByRule.get(rule.id) ?? []) {
      if (registration.saleOrderId === null) {
        continue;
      }
      const group = registrationsBySaleOrder.get(registration.saleOrderId) ?? [];
      group.push(registration);
      registrationsBySaleOrder.set(registration.saleOrderId, group);
    }

    // for each grouped registrations, prepare result with group and lead (:40-45)
    const saleOrderGroups: LeadGroupingEntry<R>[] = [];
    for (const [saleOrderId, registrations] of registrationsBySaleOrder) {
      saleOrderGroups.push({
        existingLeadIds: input.relatedLeads
          .filter(
            (lead) => lead.eventLeadRuleId === rule.id && leadTargetsSaleOrder(lead, saleOrderId),
          )
          .map((lead) => lead.id),
        groupKey: { kind: 'sale_order', saleOrderId },
        registrations: sortedById(registrations),
      });
    }
    if (saleOrderGroups.length > 0) {
      grouping.set(rule.id, [...(grouping.get(rule.id) ?? []), ...saleOrderGroups]);
    }
  }
  return grouping;
}
