// Pure ports of Odoo 20 purchase_alternative wizard decisions.
// Source: odoo-old/addons/purchase_alternative/wizard/purchase_alternative_create.py
//   _compute_purchase_warn_msg  :24-39
//   action_create_alternative   :41-56
//   _get_alternative_values     :58-87
//   _get_alternative_line_value :89-99
//
// The caller resolves partners, supplier infos and origin lines and performs
// the creates. Values keep Odoo's field names so they can be written as-is.

import { hasNamedDisplayType, type DomainLeaf } from './selection';

/** copy_products default (purchase_alternative_create.py:20). */
export const COPY_PRODUCTS_DEFAULT = true;

export interface WarnPartnerInfo {
  readonly name: string;
  readonly warningMessage: string | null;
  readonly parent: { readonly name: string; readonly warningMessage: string | null } | null;
}

export interface WarnLineInfo {
  readonly productName: string;
  readonly warningMessage: string | null;
}

export interface PurchaseWarnMsgInput {
  /** purchase.group_warning_purchase membership of the user. */
  readonly hasWarningGroup: boolean;
  readonly partners: readonly WarnPartnerInfo[];
  readonly copyProducts: boolean;
  readonly originLines: readonly WarnLineInfo[];
}

export function formatPartnerWarning(partnerName: string, warningMessage: string): string {
  return `Warning for ${partnerName}:\n${warningMessage}\n`;
}

export function formatProductWarning(productName: string, warningMessage: string): string {
  return `Warning for ${productName}:\n${warningMessage}\n`;
}

/**
 * _compute_purchase_warn_msg (purchase_alternative_create.py:24-39): the
 * vendor warnings (a partner without one falls back to its company) plus the
 * product purchase warnings. Faithful to the source, the partner warning
 * replaces the message and the product warnings are appended inside the
 * partner loop, so they repeat per partner and never appear without one.
 */
export function computePurchaseWarnMsg(input: PurchaseWarnMsgInput): string {
  let message = '';
  if (!input.hasWarningGroup) return message;
  for (const partner of input.partners) {
    const source = partner.warningMessage ? partner : partner.parent;
    if (source?.warningMessage) {
      message = formatPartnerWarning(source.name, source.warningMessage);
    }
    if (input.copyProducts && input.originLines.length > 0) {
      for (const line of input.originLines) {
        if (line.warningMessage) {
          message += formatProductWarning(line.productName, line.warningMessage);
        }
      }
    }
  }
  return message;
}

export interface SupplierInfo {
  readonly partnerId: number;
  readonly productTmplId: number;
  readonly productCode: string | null;
  readonly productName: string | null;
}

/**
 * _get_alternative_values (purchase_alternative_create.py:64-72): the searched
 * supplier infos with a vendor code or name, grouped as partner id to product
 * template ids. The search domain and the search itself are the caller's.
 */
export function groupSupplierTemplateIdsByPartner(
  infos: readonly SupplierInfo[],
): Map<number, Set<number>> {
  const grouped = new Map<number, Set<number>>();
  for (const info of infos) {
    if (!info.productCode && !info.productName) continue;
    const templates = grouped.get(info.partnerId) ?? new Set<number>();
    templates.add(info.productTmplId);
    grouped.set(info.partnerId, templates);
  }
  return grouped;
}

export interface AlternativeOriginLine {
  readonly productId: number;
  readonly productTmplId: number;
  readonly productQty: number;
  readonly uomId: number;
  readonly displayType: string | null;
  readonly analyticDistribution: Readonly<Record<string, number>> | null;
  readonly name: string;
}

export interface AlternativeLineValues {
  readonly product_id: number;
  readonly product_qty: number;
  readonly uom_id: number;
  readonly display_type: string | null;
  readonly analytic_distribution: Readonly<Record<string, number>> | null;
  readonly name?: string;
}

/**
 * _get_alternative_line_value (purchase_alternative_create.py:89-99): copies
 * the product, quantity, unit, display type and analytic distribution. The
 * name is copied for section/note lines and when the vendor has no specific
 * description for the product template.
 */
export function computeAlternativeLineValues(
  line: AlternativeOriginLine,
  describedTemplateIds: ReadonlySet<number>,
): AlternativeLineValues {
  const hasProductDescription = describedTemplateIds.has(line.productTmplId);
  const values: AlternativeLineValues = {
    product_id: line.productId,
    product_qty: line.productQty,
    uom_id: line.uomId,
    display_type: line.displayType,
    analytic_distribution: line.analyticDistribution,
  };
  if (hasNamedDisplayType(line.displayType) || !hasProductDescription) {
    return { ...values, name: line.name };
  }
  return values;
}

export interface AlternativeOrigin {
  readonly dateOrder: string | null;
  readonly userId: number | null;
  readonly destAddressId: number | null;
  readonly origin: string | null;
  readonly orderLines: readonly AlternativeOriginLine[];
}

export interface AlternativePartner {
  readonly id: number;
  /** property_purchase_currency_id. */
  readonly purchaseCurrencyId: number | null;
  /** property_supplier_payment_term_id. */
  readonly supplierPaymentTermId: number | null;
}

export interface AlternativeOrderValuesInput {
  readonly partners: readonly AlternativePartner[];
  readonly origin: AlternativeOrigin | null;
  readonly copyProducts: boolean;
  readonly companyCurrencyId: number;
  readonly describedTemplateIdsByPartner: ReadonlyMap<number, ReadonlySet<number>>;
}

export interface AlternativeOrderValues {
  readonly date_order: string | null;
  readonly partner_id: number;
  readonly user_id: number | null;
  readonly dest_address_id: number | null;
  readonly origin: string | null;
  readonly currency_id: number;
  readonly payment_term_id: number | null;
  readonly order_line?: readonly AlternativeLineValues[];
}

/**
 * _get_alternative_values (purchase_alternative_create.py:58-87): one purchase
 * order value per partner, with the origin's dates, user, address and origin,
 * the vendor purchase currency (else the company currency), the vendor payment
 * term, and the copied origin lines. No requisition is ever set: the action
 * context forces default_requisition_id to false.
 */
export function computeAlternativeOrderValues(
  input: AlternativeOrderValuesInput,
): AlternativeOrderValues[] {
  return input.partners.map((partner) => {
    const describedTemplateIds =
      input.describedTemplateIdsByPartner.get(partner.id) ?? new Set<number>();
    const values: AlternativeOrderValues = {
      date_order: input.origin?.dateOrder ?? null,
      partner_id: partner.id,
      user_id: input.origin?.userId ?? null,
      dest_address_id: input.origin?.destAddressId ?? null,
      origin: input.origin?.origin ?? null,
      currency_id: partner.purchaseCurrencyId ?? input.companyCurrencyId,
      payment_term_id: partner.supplierPaymentTermId,
    };
    if (input.copyProducts && input.origin) {
      return {
        ...values,
        order_line: input.origin.orderLines.map((line) =>
          computeAlternativeLineValues(line, describedTemplateIds),
        ),
      };
    }
    return values;
  });
}

/**
 * action_create_alternative (purchase_alternative_create.py:41-56): one
 * alternative opens its form, several open the filtered list.
 */
export interface AlternativeCreateAction {
  readonly type: 'ir.actions.act_window';
  readonly viewMode: string;
  readonly resModel: 'purchase.order';
  readonly resId?: number;
  readonly name?: string;
  readonly domain?: readonly DomainLeaf[];
}

export function buildAlternativeCreateAction(
  alternativePoIds: readonly number[],
): AlternativeCreateAction {
  const action: AlternativeCreateAction = {
    type: 'ir.actions.act_window',
    viewMode: 'list,kanban,form,calendar',
    resModel: 'purchase.order',
  };
  if (alternativePoIds.length === 1) {
    return { ...action, resId: alternativePoIds[0]!, viewMode: 'form' };
  }
  return {
    ...action,
    name: 'Alternative Purchase Orders',
    domain: [['id', 'in', [...alternativePoIds]]],
  };
}

/**
 * action_create_alternative (purchase_alternative_create.py:42-43): the
 * context the alternative orders are created with.
 */
export function computeAlternativeCreateContext(originPoId: number): {
  readonly origin_po_id: number;
  readonly default_requisition_id: false;
} {
  return { origin_po_id: originPoId, default_requisition_id: false };
}
