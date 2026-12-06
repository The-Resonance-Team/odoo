// Pure port of Odoo 20 partner SQL/ORM constraints.
// Source: odoo-old/odoo/addons/base/models/res_partner.py.

export interface PartnerNameCheckValues {
  readonly name?: string | null;
  readonly type?: string | null;
}

// _check_name (res_partner.py:422-426): the SQL constraint is
// (type = 'contact' AND name IS NOT NULL) OR type <> 'contact'.
// An empty string is NOT NULL, so it passes, and a NULL type makes the whole
// check NULL, which PostgreSQL accepts; only the literal 'contact' requires a
// name. The field default is 'contact' (res_partner.py:353-354).
export function checkPartnerName(partner: PartnerNameCheckValues): string | null {
  if (partner.type === 'contact' && partner.name == null) {
    return 'Contacts require a name';
  }
  return null;
}

// _check_parent_id (res_partner.py:611-614) raises when _has_cycle() is true.
// _has_cycle (odoo/orm/models.py:5125-5184) reports a loop only when the
// checked record is reachable from itself, so a cycle elsewhere on the chain
// is not reported. The port keeps that per-record behavior.
export function checkPartnerParent(
  partnerId: bigint,
  parentById: ReadonlyMap<bigint, bigint | null | undefined>,
): string | null {
  let current = partnerId;
  const visited = new Set<bigint>();
  for (;;) {
    const parent = parentById.get(current) ?? null;
    if (parent == null) {
      return null;
    }
    if (parent === partnerId) {
      return 'You cannot create recursive Partner hierarchies.';
    }
    if (visited.has(parent)) {
      // A cycle that does not contain the checked record: _has_cycle is false.
      return null;
    }
    visited.add(parent);
    current = parent;
  }
}

export interface PartnerCompanyValues {
  readonly id: bigint;
  readonly isCompany?: boolean | null;
  readonly companyId?: bigint | null;
}

export interface CompanyPartnerLink {
  readonly companyId: bigint;
  readonly partnerId: bigint;
}

// _check_partner_company (res_partner.py:616-626): for every company partner
// with a company_id, the company whose partner_id is that partner must be the
// same company. The caller supplies the res.company rows as links.
export function checkPartnerCompany(
  partner: PartnerCompanyValues,
  companies: Iterable<CompanyPartnerLink>,
): string | null {
  if (!partner.isCompany || partner.companyId == null) {
    return null;
  }
  for (const company of companies) {
    if (company.partnerId !== partner.id) {
      continue;
    }
    if (company.companyId !== partner.companyId) {
      return 'The company assigned to this partner does not match the company this partner represents.';
    }
  }
  return null;
}
