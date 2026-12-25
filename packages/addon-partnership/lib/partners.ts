// Pure port of the Odoo 20 `partnership` partner-grade defaults and the
// partner-count/label computes shared by `res.partner.grade`,
// `product.pricelist` and `res.company`. Grouped read results are plain
// inputs: the ORM fields, `_read_group` calls and compute wiring stay with
// the caller.
//
// Sources:
//   odoo-old/addons/partnership/models/res_partner_grade.py:8,11-12,19-32
//   odoo-old/addons/partnership/models/product_pricelist.py:12-26
//   odoo-old/addons/partnership/models/res_company.py:9-12

/** `_order = 'sequence'` (res_partner_grade.py:8). */
export const PARTNER_GRADE_ORDER = 'sequence';

/** `sequence = fields.Integer(default=10)` (res_partner_grade.py:11). */
export const PARTNER_GRADE_DEFAULT_SEQUENCE = 10;

/** `active = fields.Boolean(default=True)` (res_partner_grade.py:12). */
export const PARTNER_GRADE_DEFAULT_ACTIVE = true;

/** `partnership_label` default (res_company.py:10), English source text. */
export const DEFAULT_PARTNERSHIP_LABEL = 'Members';

/** One `_read_group` row: a grouped record id and its `__count` aggregate. */
export interface PartnerCountGroup {
  readonly id: number;
  readonly count: number;
}

/**
 * `_compute_partners_count` in `res.partner.grade` (:19-27) and
 * `product.pricelist` (:12-20): a grouped count per record id and 0 for a
 * record with no group. The `_read_group` call and the field assignment are
 * the caller's.
 */
export function computePartnersCount(
  recordIds: readonly number[],
  groups: readonly PartnerCountGroup[],
): Readonly<Record<number, number>> {
  const mapped = new Map(groups.map((group) => [group.id, group.count]));
  const counts: Record<number, number> = {};
  for (const id of recordIds) {
    counts[id] = mapped.get(id) ?? 0;
  }
  return counts;
}

/**
 * `_compute_partners_label` (res_partner_grade.py:29-32,
 * product_pricelist.py:22-26): the record company's label, or the current
 * company's. Python `or`: an empty label falls back.
 */
export function computePartnersLabel(
  companyLabel: string | null | undefined,
  currentCompanyLabel: string | null | undefined,
): string {
  return companyLabel || currentCompanyLabel || '';
}
