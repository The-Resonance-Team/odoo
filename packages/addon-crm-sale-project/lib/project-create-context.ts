// _get_project_create_from_lead_context
// (odoo-old/addons/crm_sale_project/models/crm_lead.py:37-70) and the context
// of action_create_project (:72-83).
//
// The ORM reads are the caller's: the lead's orders, the matching sale order
// lines (already in recordset order, sale.order.line _order is
// "order_id, sequence, id", sale_order_line.py:21) and the lead's company and
// partner ids. A service sale line drives the project defaults, chosen by
// delivered method with timesheets first, then milestones, then manual
// (:52-55).

/** A sale.order.line row the project creation context reads. */
export interface LeadSaleLine {
  readonly id: bigint;
  readonly orderId: bigint;
  readonly isService: boolean;
  readonly qtyDeliveredMethod: string;
}

export interface ProjectCreateContextInput {
  readonly leadId: bigint;
  /** self.company_id.id; null for the empty record. */
  readonly companyId: bigint | null;
  /** self.partner_id.id; null for the empty record. */
  readonly partnerId: bigint | null;
  /** self.order_ids, in recordset order. */
  readonly orderIds: readonly bigint[];
  /** sale.order.line rows, in recordset order. */
  readonly saleLines: readonly LeadSaleLine[];
}

/** The context keys _get_project_create_from_lead_context returns, in order. */
export interface ProjectCreateContext {
  readonly default_company_id: bigint | null;
  readonly default_lead_id: bigint;
  readonly default_partner_id: bigint | null;
  readonly default_allow_billable: true;
  readonly default_reinvoiced_sale_order_id: bigint | null;
  readonly default_sale_line_id: bigint | null;
  readonly lead_company_id: bigint | null;
}

/** The qty_delivered_method values the read_group domain keeps (:45). */
export const PROJECT_SALE_METHODS = ['timesheets', 'milestones', 'manual'] as const;

/**
 * The sale line selection (:40-55): the read_group domain keeps service lines
 * of the lead's orders whose delivered method is timesheets, milestones or
 * manual (:43-45); the first non-empty group in that priority order wins and
 * its first recordset record is taken (:52-55). The input rows keep recordset
 * order, so the first row of a group is Odoo's `sols[:1]`.
 */
export function selectProjectCreateSaleLine(
  saleLines: readonly LeadSaleLine[],
  orderIds: readonly bigint[],
): LeadSaleLine | null {
  const orders = new Set(orderIds);
  const methods = new Set<string>(PROJECT_SALE_METHODS);
  const groups = new Map<string, LeadSaleLine[]>();
  for (const line of saleLines) {
    if (!orders.has(line.orderId) || !line.isService || !methods.has(line.qtyDeliveredMethod)) {
      continue;
    }
    const group = groups.get(line.qtyDeliveredMethod) ?? [];
    group.push(line);
    groups.set(line.qtyDeliveredMethod, group);
  }
  for (const method of PROJECT_SALE_METHODS) {
    const first = groups.get(method)?.[0];
    if (first) {
      return first;
    }
  }
  return null;
}

/**
 * _get_project_create_from_lead_context (crm_lead.py:37-70): the company,
 * lead and partner defaults, billable forced on, the reinvoiced order and sale
 * line defaults, and the lead company for the template domain. Without a
 * selected sale line the first order is the reinvoiced one (:56-60).
 */
export function computeProjectCreateContext(
  input: ProjectCreateContextInput,
): ProjectCreateContext {
  const saleLine = selectProjectCreateSaleLine(input.saleLines, input.orderIds);
  const defaultOrderId = saleLine ? saleLine.orderId : (input.orderIds[0] ?? null);
  return {
    default_company_id: input.companyId,
    default_lead_id: input.leadId,
    default_partner_id: input.partnerId,
    default_allow_billable: true,
    default_reinvoiced_sale_order_id: defaultOrderId,
    default_sale_line_id: saleLine?.id ?? null,
    lead_company_id: input.companyId,
  };
}

/** The action name action_create_project sets (crm_lead.py:77); English only. */
export const CREATE_PROJECT_ACTION_NAME = 'Create a Project';

export interface CreateProjectActionInput extends ProjectCreateContextInput {
  /** self.name. */
  readonly leadName: string;
}

/**
 * action_create_project (crm_lead.py:72-83): the wizard action named "Create a
 * Project" whose context is the lead context plus `default_name`. The view id
 * lookup and the wizard action it spreads are data, out of scope.
 */
export function computeCreateProjectAction(input: CreateProjectActionInput): {
  readonly name: string;
  readonly context: ProjectCreateContext & { readonly default_name: string };
} {
  return {
    name: CREATE_PROJECT_ACTION_NAME,
    context: { ...computeProjectCreateContext(input), default_name: input.leadName },
  };
}
