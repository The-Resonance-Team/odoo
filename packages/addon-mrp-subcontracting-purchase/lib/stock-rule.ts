// Pure ports of Odoo 20 stock.rule subcontracting bridges in
// mrp_subcontracting_purchase. Source:
// odoo-old/addons/mrp_subcontracting_purchase/models/stock_rule.py
//   _get_lead_days      :7-54
//   _notify_responsible :56-61
// super() results, _bom_subcontract_find, seller selection and the vendor
// notification mail stay with the caller.

export interface SubcontractDelayDescriptionEntry {
  /** Keyed instead of translated; keys mirror Odoo's description labels. */
  readonly key: string;
  readonly days: number;
}

export interface SubcontractLeadDaysInput {
  /** bool(product.sudo().bom_ids). */
  readonly hasProductBom: boolean;
  /** bool(self.filtered(lambda r: r.action == 'buy')). */
  readonly hasBuyRule: boolean;
  /** product._select_seller(...) or values['supplierinfo']._get_seller_info(). */
  readonly sellerInfo: { readonly delay: number } | null;
  /** bool(mrp.bom._bom_subcontract_find(...)). */
  readonly hasSubcontractBom: boolean;
  /** bom.produce_delay. */
  readonly produceDelay: number;
  /** bom.days_to_prepare_mo (DTPMO). */
  readonly daysToPrepareMo: number;
  /** super(StockRule, self - buy_rule)._get_lead_days(...). */
  readonly baseDelays: Readonly<Record<string, number>>;
  readonly baseDelayDescription: readonly SubcontractDelayDescriptionEntry[];
  /** super(...) on the buy rule with ignore_vendor_lead_time and global_horizon_days=0. */
  readonly extraDelays: Readonly<Record<string, number>>;
  readonly extraDelayDescription: readonly SubcontractDelayDescriptionEntry[];
  /** super()._get_lead_days(...) on self, used for every early return. */
  readonly fallback: {
    readonly delays: Readonly<Record<string, number>>;
    readonly delayDescription: readonly SubcontractDelayDescriptionEntry[];
  };
  readonly bypassDelayDescription: boolean;
}

export interface SubcontractLeadDaysResult {
  readonly delays: Readonly<Record<string, number>>;
  readonly delayDescription: readonly SubcontractDelayDescriptionEntry[];
}

/**
 * _get_lead_days (stock_rule.py:7-54): subcontracting delay is
 * max(Vendor lead time, Manufacturing lead time + DTPMO) plus the extra delays
 * of the buy rule (which include Days to Purchase). The manufacturing branch
 * reports receipt date, manufacturing lead time, production start date and
 * days to supply components; the vendor branch reports receipt date and vendor
 * lead time.
 */
export function computeSubcontractLeadDays(
  input: SubcontractLeadDaysInput,
): SubcontractLeadDaysResult {
  if (
    !input.hasProductBom ||
    !input.hasBuyRule ||
    input.sellerInfo === null ||
    !input.hasSubcontractBom
  ) {
    return {
      delays: { ...input.fallback.delays },
      delayDescription: [...input.fallback.delayDescription],
    };
  }

  const delays: Record<string, number> = { ...input.baseDelays };
  const delayDescription = input.bypassDelayDescription ? [] : [...input.baseDelayDescription];
  const sellerDelay = input.sellerInfo.delay;

  if (sellerDelay >= input.produceDelay + input.daysToPrepareMo) {
    delays.total_delay = (delays.total_delay ?? 0) + sellerDelay;
    delays.purchase_delay = (delays.purchase_delay ?? 0) + sellerDelay;
    if (!input.bypassDelayDescription) {
      delayDescription.push({ key: 'receipt_date', days: sellerDelay });
      delayDescription.push({ key: 'vendor_lead_time', days: sellerDelay });
    }
  } else {
    const manufactureDelay = input.produceDelay;
    delays.total_delay = (delays.total_delay ?? 0) + manufactureDelay;
    delays.purchase_delay = (delays.purchase_delay ?? 0) + manufactureDelay;
    if (!input.bypassDelayDescription) {
      delayDescription.push({ key: 'receipt_date', days: manufactureDelay });
      delayDescription.push({ key: 'manufacturing_lead_time', days: manufactureDelay });
    }
    const daysToOrder = input.daysToPrepareMo;
    delays.total_delay = (delays.total_delay ?? 0) + daysToOrder;
    delays.purchase_delay = (delays.purchase_delay ?? 0) + daysToOrder;
    if (!input.bypassDelayDescription) {
      delayDescription.push({ key: 'production_start_date', days: daysToOrder });
      delayDescription.push({ key: 'days_to_supply_components', days: daysToOrder });
    }
  }

  for (const [key, value] of Object.entries(input.extraDelays)) {
    delays[key] = (delays[key] ?? 0) + value;
  }
  return {
    delays,
    delayDescription: [...delayDescription, ...input.extraDelayDescription],
  };
}

/** _notify_responsible (stock_rule.py:56-61): the partners notified on the PO. */
export function computeSubcontractNotifiedPartnerIds(
  responsiblePartnerId: bigint | null,
  orderUserPartnerId: bigint | null,
): bigint[] {
  const ids = new Set<bigint>();
  if (responsiblePartnerId !== null) ids.add(responsiblePartnerId);
  if (orderUserPartnerId !== null) ids.add(orderUserPartnerId);
  return [...ids];
}
