// Pure port of the Odoo 20 sale_mrp guard on kit BoMs.
// Source: odoo-old/addons/sale_mrp/models/mrp_bom.py:10-43.
// The searches, the UserError and the translated message stay in the caller;
// this module decides and returns the problematic sale line ids and product
// names.

/** mrp.bom.write values that matter to the guard. */
export interface BomLockVals {
  readonly active?: boolean;
  readonly type?: string;
}

/**
 * The write condition of mrp.bom.write: the guard runs when the BoM is being
 * deactivated, or when one of the BoMs is a kit and the new type is not
 * phantom (a missing type defaults to phantom, so it only runs on an explicit
 * change).
 */
export function shouldEnsureBomIsFree(bomTypes: readonly string[], vals: BomLockVals): boolean {
  const active = vals.active ?? true;
  const newType = vals.type ?? 'phantom';
  return !active || (bomTypes.includes('phantom') && newType !== 'phantom');
}

/** The mrp.bom facts _ensure_bom_is_free reads. */
export interface BomLockBom {
  readonly active: boolean;
  readonly type: string;
  /** mrp.bom.product_id, null when the BoM targets a template. */
  readonly productId: bigint | null;
  /** mrp.bom.product_tmpl_id.product_variant_ids. */
  readonly productTemplateVariantIds: readonly bigint[];
  /** mrp.bom.company_id, null for no company (Odoo's False). */
  readonly companyId: bigint | null;
}

/** The sale.order.line facts the search domain and the company test read. */
export interface BomLockSaleLine {
  readonly id: bigint;
  readonly productId: bigint;
  /** sale.order.line.company_id, null for no company. */
  readonly companyId: bigint | null;
  readonly state: string;
  readonly invoiceStatus: string;
  /** sale.order.line.move_ids.state. */
  readonly moveStates: readonly string[];
  /** product_id.display_name, for the error message. */
  readonly productDisplayName: string;
}

export interface BomLockPlan {
  /** Sale order lines that block the write or unlink. */
  readonly problematicLineIds: readonly bigint[];
  /** Unique display names of their products, in line id order. */
  readonly productNames: readonly string[];
}

/**
 * _ensure_bom_is_free: for active kit BoMs, the products they cover are locked
 * by sale lines that are confirmed, not fully invoiced and have a
 * non-cancelled move. A BoM without a company locks the product for every
 * company; otherwise only lines of its company are locked. Odoo accumulates
 * the product ids across BoMs, so a later BoM's company also applies to the
 * earlier BoM's products; that behavior is kept.
 */
export function planBomLock(
  boms: readonly BomLockBom[],
  saleLines: readonly BomLockSaleLine[],
): BomLockPlan {
  const productIds: bigint[] = [];
  const productBomCompanyIds = new Map<bigint, Set<bigint | null>>();
  for (const bom of boms) {
    if (!bom.active || bom.type !== 'phantom') continue;
    productIds.push(...(bom.productId !== null ? [bom.productId] : bom.productTemplateVariantIds));
    for (const productId of productIds) {
      const companyIds = productBomCompanyIds.get(productId) ?? new Set<bigint | null>();
      companyIds.add(bom.companyId);
      productBomCompanyIds.set(productId, companyIds);
    }
  }
  if (productIds.length === 0) return { problematicLineIds: [], productNames: [] };

  const problematicLineIds = new Set<bigint>();
  for (const line of saleLines) {
    if (line.state !== 'sale') continue;
    if (line.invoiceStatus !== 'no' && line.invoiceStatus !== 'to invoice') continue;
    const companyIds = productBomCompanyIds.get(line.productId);
    if (companyIds === undefined) continue;
    if (!line.moveStates.some((state) => state !== 'cancel')) continue;
    if (companyIds.has(null) || (line.companyId !== null && companyIds.has(line.companyId))) {
      problematicLineIds.add(line.id);
    }
  }

  const productNames: string[] = [];
  const orderedLines = [...saleLines].sort((left, right) =>
    left.id < right.id ? -1 : left.id > right.id ? 1 : 0,
  );
  for (const line of orderedLines) {
    if (!problematicLineIds.has(line.id)) continue;
    if (!productNames.includes(line.productDisplayName)) {
      productNames.push(line.productDisplayName);
    }
  }
  return { problematicLineIds: [...problematicLineIds], productNames };
}
