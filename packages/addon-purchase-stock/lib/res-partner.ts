// Pure ports of Odoo 20 purchase_stock res.partner behavior.
// Source: odoo-old/addons/purchase_stock/models/res_partner.py
//   _compute_on_time_rate :41-78
//   name_search           :80-97
//   _compute_display_name :99-109
//
// The functions take plain values: no recordset, ORM cache, database or
// translation.

export interface OnTimeOrderLine {
  readonly id: bigint;
  readonly partnerId: bigint;
  /** product_uom_qty. */
  readonly productUomQty: number;
  readonly datePromised: Date;
}

export interface OnTimeMove {
  readonly purchaseLineId: bigint;
  readonly date: Date;
  readonly quantity: number;
}

/**
 * _compute_on_time_rate (res_partner.py:41-78): for each partner, the share of
 * ordered quantity received no later than the promised date, as a percentage.
 * A partner without eligible lines, or with no ordered quantity, gets -1 (no
 * data).
 */
export function computeOnTimeRate(input: {
  readonly lines: readonly OnTimeOrderLine[];
  readonly moves: readonly OnTimeMove[];
  readonly partnerIds: readonly bigint[];
}): Map<bigint, number> {
  const receivedByLine = new Map<bigint, number>();
  for (const move of input.moves) {
    const line = input.lines.find((candidate) => candidate.id === move.purchaseLineId);
    if (!line) continue;
    if (move.date.toISOString().slice(0, 10) > line.datePromised.toISOString().slice(0, 10)) {
      continue;
    }
    receivedByLine.set(line.id, (receivedByLine.get(line.id) ?? 0) + move.quantity);
  }
  const totals = new Map<bigint, { onTime: number; ordered: number }>();
  for (const line of input.lines) {
    const total = totals.get(line.partnerId) ?? { onTime: 0, ordered: 0 };
    total.ordered += line.productUomQty;
    total.onTime += receivedByLine.get(line.id) ?? 0;
    totals.set(line.partnerId, total);
  }
  const result = new Map<bigint, number>();
  for (const partnerId of input.partnerIds) {
    const total = totals.get(partnerId);
    result.set(partnerId, total && total.ordered ? (total.onTime / total.ordered) * 100 : -1);
  }
  return result;
}

export interface NameSearchEntry {
  readonly id: bigint;
  readonly name: string;
}

/**
 * name_search (res_partner.py:80-97), ordering part: with the supplier
 * highlight and a product in context, the product's vendors come first, the
 * extra vendor results are appended and the list is capped. The vendor search
 * is the caller's; this orders and limits the combined result.
 */
export function sortNameSearchVendors(input: {
  readonly highlightSupplier: boolean;
  readonly hasProduct: boolean;
  readonly results: readonly NameSearchEntry[];
  readonly sellerPartnerIds: readonly bigint[];
  readonly extraVendorResults?: readonly NameSearchEntry[];
  readonly limit: number;
}): NameSearchEntry[] {
  if (!input.highlightSupplier || !input.hasProduct) return [...input.results];
  let results = [...input.results, ...(input.extraVendorResults ?? [])];
  results = results
    .map((entry, index) => ({ entry, index }))
    .sort((left, right) => {
      const leftVendor =
        left.entry.id !== null && input.sellerPartnerIds.includes(left.entry.id) ? 0 : 1;
      const rightVendor =
        right.entry.id !== null && input.sellerPartnerIds.includes(right.entry.id) ? 0 : 1;
      return leftVendor - rightVendor || left.index - right.index;
    })
    .map(({ entry }) => entry);
  return input.limit ? results.slice(0, input.limit) : results;
}

/**
 * _compute_display_name (res_partner.py:99-109): when the supplier highlight
 * is on in an expanded dropdown with a product, the product's vendors are
 * shown bold (markdown).
 */
export function computeHighlightedDisplayName(input: {
  readonly highlightSupplier: boolean;
  readonly formattedDisplayName: boolean;
  readonly hasProduct: boolean;
  readonly partnerId: bigint;
  readonly sellerPartnerIds: readonly bigint[];
  readonly currentDisplayName: string;
}): string {
  if (!input.highlightSupplier || !input.formattedDisplayName || !input.hasProduct) {
    return input.currentDisplayName;
  }
  return input.sellerPartnerIds.includes(input.partnerId)
    ? `**${input.currentDisplayName}**`
    : input.currentDisplayName;
}
