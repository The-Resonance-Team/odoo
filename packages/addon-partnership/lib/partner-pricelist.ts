// Pure port of the `res.partner.write` grade/pricelist decision from the
// Odoo 20 `partnership` addon. The caller browses the grade, raises the
// UserError and performs the write.
//
// Source: odoo-old/addons/partnership/models/res_partner.py:12-24

/**
 * The grade values the write decision reads (`grade.default_pricelist_id`
 * and `grade.name`).
 */
export interface PartnerGradePricelist {
  readonly name: string;
  readonly defaultPricelistId: number | null;
}

/**
 * The `vals` keys the decision reads and writes. Odoo's `vals` is an open
 * dict; extra keys pass through the caller, not this helper.
 */
export interface PartnerPricelistValues {
  readonly gradeId?: number | null;
  readonly specificPropertyProductPricelist?: number | null;
  readonly propertyProductPricelist?: number | null;
}

export type PartnerPricelistResult =
  | { readonly ok: true; readonly vals: PartnerPricelistValues }
  | { readonly ok: false; readonly message: string };

/** The UserError message (res_partner.py:18-21), English source text. */
export function partnerPricelistConflictMessage(gradeName: string): string {
  return `You are trying to assign two different pricelists (one directly and one from grade (${gradeName})).`;
}

/**
 * `ResPartner.write` (:12-24): when the incoming grade has a default
 * pricelist, an explicitly assigned pricelist must be that same one; a
 * conflicting one is an error, otherwise the grade's pricelist is written to
 * `specific_property_product_pricelist`.
 *
 * Odoo mutates `vals` in place and returns `super().write(vals)`; this port
 * never mutates the input and returns the values to write.
 */
export function applyPartnerGradePricelist(
  vals: PartnerPricelistValues,
  grade: PartnerGradePricelist,
): PartnerPricelistResult {
  if (!vals.gradeId) {
    return { ok: true, vals };
  }
  if (!grade.defaultPricelistId) {
    return { ok: true, vals };
  }
  const pricelist = vals.specificPropertyProductPricelist || vals.propertyProductPricelist;
  if (pricelist && pricelist !== grade.defaultPricelistId) {
    return { ok: false, message: partnerPricelistConflictMessage(grade.name) };
  }
  return {
    ok: true,
    vals: {
      ...vals,
      specificPropertyProductPricelist: grade.defaultPricelistId,
    },
  };
}
