// Partner identity for the DIN 5008 sale address decisions.
//
// Source: odoo-old/addons/l10n_din5008_sale/report/din5008_sale_templates.xml:54-56,59,63,72-73
// and report/din5008_sale_order_layout.xml:11,18 (Odoo 20). Odoo compares
// recordsets and reads partner.vat; the caller owns the partner records, so a
// partner here is an id plus the fields the templates read.

/** A partner reduced to the fields the address templates read. */
export interface SaleAddressPartner {
  readonly id: number;
  /** `partner.vat`. */
  readonly vat?: string | null;
}

/**
 * Recordset equality as Odoo evaluates it in QWeb: two empty many2one values
 * are equal, and a set partner differs from an empty one. Ids are the stable
 * equivalent of comparing record identity.
 */
export function samePartner(
  left: SaleAddressPartner | null | undefined,
  right: SaleAddressPartner | null | undefined,
): boolean {
  const a = left ?? null;
  const b = right ?? null;
  if (a === null || b === null) {
    return a === b;
  }
  return a.id === b.id;
}
