// sale_service sale.order.line display-name overrides
// (odoo-old/addons/sale_service/models/sale_order_line.py:39-79).
//
// The ORM reads stay in the caller: order, product and partner names arrive as
// plain strings, and format_amount arrives as a callback because currency
// formatting belongs to the caller.

import type { RecordId } from './service-line';

export interface ServiceLineDisplayLine {
  readonly id: RecordId;
  readonly isService: boolean;
  /** order_id.name. */
  readonly orderName: string;
  /** product_id.display_name. */
  readonly productDisplayName: string;
  /** order_partner_id.name. */
  readonly partnerName: string;
  /** price_unit, formatted only with with_price_unit. */
  readonly priceUnit: number;
  /** currency_id, passed through to the formatter. */
  readonly currency?: unknown;
}

export interface ServiceLineDisplayOptions {
  /** context['formatted_display_name']; the override is skipped when falsy. */
  readonly formattedDisplayName?: boolean;
  /** context['with_price_unit']; appends the formatted unit price when set. */
  readonly withPriceUnit?: boolean;
  /** odoo.tools.format_amount(env, amount, currency); required with a price. */
  readonly formatAmount?: (amount: number, currency: unknown) => string;
}

export interface ServiceLineDisplayPlan {
  /** display_name of every service line. */
  readonly displayNames: ReadonlyMap<RecordId, string>;
  /** Lines the caller computes with the base (super) implementation. */
  readonly baseLineIds: readonly RecordId[];
}

/**
 * _compute_display_name (:39-53): with formatted_display_name in context, a
 * service line is named "order - product --(partner)--", plus the unit price
 * when with_price_unit is set. Every other line keeps the base compute.
 */
export function planServiceLineDisplayNames(
  lines: readonly ServiceLineDisplayLine[],
  options: ServiceLineDisplayOptions = {},
): ServiceLineDisplayPlan {
  const displayNames = new Map<RecordId, string>();
  if (!options.formattedDisplayName) {
    return { displayNames, baseLineIds: lines.map((line) => line.id) };
  }
  const baseLineIds: RecordId[] = [];
  for (const line of lines) {
    if (!line.isService) {
      baseLineIds.push(line.id);
      continue;
    }
    let name = `${line.orderName} - ${line.productDisplayName} --(${line.partnerName})--`;
    if (options.withPriceUnit) {
      if (!options.formatAmount) {
        throw new Error('formatAmount is required when withPriceUnit is set');
      }
      name += ` --(${options.formatAmount(line.priceUnit, line.currency)})--`;
    }
    displayNames.set(line.id, name);
  }
  return { displayNames, baseLineIds };
}

export interface AdditionalNameLine {
  readonly id: RecordId;
  /** order_id, the first grouping key. */
  readonly orderId: RecordId | null;
  /** product_id, the second grouping key. */
  readonly productId: RecordId | null;
  readonly isService: boolean;
  readonly priceUnit: number;
  readonly currency?: unknown;
}

export interface AdditionalNameOptions {
  /** super()._additional_name_per_id(): the partner display per line id. */
  readonly baseNames?: ReadonlyMap<RecordId, string>;
  /** context['hide_partner_ref']: start from no base names. */
  readonly hidePartnerRef?: boolean;
  /** context['with_price_unit']: suffix repeated service groups. */
  readonly withPriceUnit?: boolean;
  /** odoo.tools.format_amount(env, amount, currency); required with a price. */
  readonly formatAmount?: (amount: number, currency: unknown) => string;
}

/**
 * _additional_name_per_id (:64-79): the base partner display per line, then
 * for a group of several lines of the same order and product that are all
 * services, "- {formatted price} {base name}" (the base name is omitted when
 * there is none, and all base names are dropped by hide_partner_ref).
 */
export function computeAdditionalNamePerId(
  lines: readonly AdditionalNameLine[],
  options: AdditionalNameOptions = {},
): Map<RecordId, string> {
  const namePerId = new Map<RecordId, string>();
  if (!options.hidePartnerRef) {
    for (const [id, name] of options.baseNames ?? []) namePerId.set(id, name);
  }
  if (!options.withPriceUnit) return namePerId;

  const groups = new Map<RecordId | null, Map<RecordId | null, AdditionalNameLine[]>>();
  for (const line of lines) {
    let byProduct = groups.get(line.orderId);
    if (!byProduct) {
      byProduct = new Map();
      groups.set(line.orderId, byProduct);
    }
    const group = byProduct.get(line.productId);
    if (group) group.push(line);
    else byProduct.set(line.productId, [line]);
  }

  for (const byProduct of groups.values()) {
    for (const group of byProduct.values()) {
      if (group.length <= 1 || !group.every((line) => line.isService)) continue;
      if (!options.formatAmount) {
        throw new Error('formatAmount is required when withPriceUnit is set');
      }
      for (const line of group) {
        const additionalName = namePerId.get(line.id);
        let name = options.formatAmount(line.priceUnit, line.currency);
        if (additionalName) name += ` ${additionalName}`;
        namePerId.set(line.id, `- ${name}`);
      }
    }
  }
  return namePerId;
}
