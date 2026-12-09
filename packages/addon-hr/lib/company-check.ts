// Pure port of Odoo 20's generic company consistency check.
// Source: odoo-old/odoo/orm/models.py.
// Recordsets, context and the translated UserError report stay in the caller.

/**
 * `_check_company_domain` (odoo/orm/models.py:3339-3349) and `_check_company`
 * (odoo/orm/models.py:3351-3441): a relational value is allowed when its
 * company is unset or belongs to the record's company. A record without a
 * company only accepts unset companies (`company_id = False`).
 */
export function isCompanyConsistent(
  recordCompanyId: bigint | null,
  relatedCompanyId: bigint | null,
): boolean {
  if (recordCompanyId == null) {
    return relatedCompanyId == null;
  }
  return relatedCompanyId == null || relatedCompanyId === recordCompanyId;
}
