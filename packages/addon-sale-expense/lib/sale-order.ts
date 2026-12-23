// Pure ports of the sale_expense extensions of sale.order.
// Source: odoo-old/addons/sale_expense/models/sale_order.py (pinned
// 67611077d3ee)
//   _compute_is_linked_to_expense_with_attachment :20-24
//   _get_expense_attachments_not_linked_yet      :26-43
//   _search_display_name                        :45-59
//   _compute_expense_count                      :61-69
//   action_copy_reinvoiced_expense_receipts      :71-79
// The attachment read group, the search, the wizard creation and the action
// building stay in the caller.

/** `Domain.NEGATIVE_OPERATORS` (odoo/orm/domains.py), as in addon-fleet. */
const NEGATIVE_OPERATORS: ReadonlySet<string> = new Set([
  'not any',
  'not any!',
  'not in',
  'not like',
  'not ilike',
  'not =like',
  'not =ilike',
  '!=',
]);

export type DomainLeaf = readonly [field: string, operator: string, value: unknown];
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];

export interface ExpenseAttachment {
  readonly id: bigint;
  readonly name: string | null;
  readonly checksum: string | null;
}

export interface SaleOrderWithExpenseAttachments {
  readonly id: bigint;
  /** `expense_ids.attachment_ids`, in recordset order. */
  readonly expenseAttachments: readonly ExpenseAttachment[];
}

/** A not yet linked attachment: `(attachment.id, attachment.name)`. */
export type NotLinkedAttachment = readonly [id: bigint, name: string | null];

/**
 * _get_expense_attachments_not_linked_yet (:26-43): per sale order, the
 * expense attachments whose checksum is not already attached to it. The
 * `ir.attachment` read group is an input: order id to aggregated checksums.
 */
export function getExpenseAttachmentsNotLinkedYet(
  orders: readonly SaleOrderWithExpenseAttachments[],
  existingChecksumsByOrderId: ReadonlyMap<bigint, readonly (string | null)[]>,
): Map<bigint, readonly NotLinkedAttachment[]> {
  const result = new Map<bigint, readonly NotLinkedAttachment[]>();
  for (const order of orders) {
    const checksums = existingChecksumsByOrderId.get(order.id) ?? [];
    result.set(
      order.id,
      order.expenseAttachments
        .filter((attachment) => !checksums.includes(attachment.checksum))
        .map((attachment) => [attachment.id, attachment.name] as const),
    );
  }
  return result;
}

/**
 * _compute_is_linked_to_expense_with_attachment (:20-24): Odoo assigns the
 * list to a Boolean field, so an empty list is false; JS arrays are always
 * truthy, hence the explicit length test.
 */
export function computeIsLinkedToExpenseWithAttachment(
  orderIds: readonly bigint[],
  attachmentsByOrderId: ReadonlyMap<bigint, readonly NotLinkedAttachment[]>,
): Map<bigint, boolean> {
  const result = new Map<bigint, boolean>();
  for (const orderId of orderIds) {
    result.set(orderId, (attachmentsByOrderId.get(orderId) ?? []).length > 0);
  }
  return result;
}

/**
 * The domain `self.sudo()._search(...)` runs in _search_display_name
 * (:56-57): the display-name domain, confirmed orders, allowed companies.
 */
export function expenseOrderQueryDomain(baseDomain: Domain, companyIds: readonly bigint[]): Domain {
  return [...baseDomain, ['state', '=', 'sale'], ['company_id', 'in', companyIds]];
}

export interface SearchDisplayNameValues {
  /** `env.context.get('sale_expense_all_order')`. */
  readonly allOrderContext: boolean;
  /** `env.user.has_group('sales_team.group_sale_salesman')`. */
  readonly isSaleSalesman: boolean;
  /** `env.user.has_group('sales_team.group_sale_salesman_all_leads')`. */
  readonly isSalesmanAllLeads: boolean;
  readonly operator: string;
  readonly value: unknown;
  /** `super()._search_display_name(operator, value)`. */
  readonly baseDomain: Domain;
  /** `self.sudo()._search(expenseOrderQueryDomain(...))`. */
  readonly matchingOrderIds: readonly bigint[];
}

/**
 * _search_display_name (:45-59): for the expense many2one, a sale salesman
 * who is not an all-leads user sees every confirmed order of the allowed
 * companies by display name only. Negative operators are not supported
 * (Odoo's NotImplemented, null here); otherwise the base domain is kept.
 */
export function searchDisplayNameDomain(values: SearchDisplayNameValues): Domain | null {
  const allOrders = values.allOrderContext && values.isSaleSalesman && !values.isSalesmanAllLeads;
  if (!allOrders) return values.baseDomain;
  if (NEGATIVE_OPERATORS.has(values.operator)) return null;
  return [['id', 'in', values.matchingOrderIds]];
}

export interface ExpenseCountGroup {
  readonly saleOrderId: bigint;
  readonly count: number;
}

/**
 * _compute_expense_count (:61-69): the expenses linked to each order, zero
 * without any.
 */
export function computeExpenseCounts(
  orderIds: readonly bigint[],
  groups: readonly ExpenseCountGroup[],
): Map<bigint, number> {
  const mapped = new Map(groups.map((group) => [group.saleOrderId, group.count] as const));
  const result = new Map<bigint, number>();
  for (const orderId of orderIds) {
    result.set(orderId, mapped.get(orderId) ?? 0);
  }
  return result;
}

export interface CopyReceiptsValues {
  readonly saleOrderId: bigint;
  /** `self.sudo().expense_ids.attachment_ids`, in recordset order. */
  readonly expenseAttachmentIds: readonly bigint[];
}

export type CopyReceiptsPlan =
  | { readonly action: 'error'; readonly error: 'no-attachment' }
  | {
      readonly action: 'open-wizard';
      readonly wizardValues: { readonly saleOrderId: bigint };
    };

/**
 * action_copy_reinvoiced_expense_receipts (:71-79): without any expense
 * attachment Odoo raises; otherwise it creates the selection wizard with the
 * order and opens it. The action's name and target are the caller's.
 */
export function planCopyReinvoicedExpenseReceipts(values: CopyReceiptsValues): CopyReceiptsPlan {
  if (values.expenseAttachmentIds.length === 0) {
    return { action: 'error', error: 'no-attachment' };
  }
  return { action: 'open-wizard', wizardValues: { saleOrderId: values.saleOrderId } };
}
