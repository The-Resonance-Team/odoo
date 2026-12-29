// Tagged domain tree shared by the crm_mail_plugin ports.
// Odoo builds ORM Domains; the port returns the same logical expression as a
// small tree so it can be tested, and later translated to SQL, without the ORM.

export type CrmLeadDomainField = 'name' | 'partner_id' | 'email_normalized' | 'email';

export type CrmLeadDomainOperator = 'ilike' | '=';

export interface CrmLeadDomainCondition {
  readonly op: 'condition';
  readonly field: CrmLeadDomainField;
  readonly operator: CrmLeadDomainOperator;
  readonly value: string | bigint;
}

export interface CrmLeadDomainGroup {
  readonly op: 'and' | 'or';
  readonly operands: readonly CrmLeadDomain[];
}

export type CrmLeadDomain = CrmLeadDomainCondition | CrmLeadDomainGroup;

/** One `(field, operator, value)` condition. */
export function domainCondition(
  field: CrmLeadDomainField,
  operator: CrmLeadDomainOperator,
  value: string | bigint,
): CrmLeadDomainCondition {
  return { op: 'condition', field, operator, value };
}

/**
 * `Domain.OR(items)` (odoo/orm/domains.py): one item is itself, several are
 * one flattened OR group, and no item is Odoo's FALSE domain (an OR with no
 * operand matches nothing, `DomainOr.ZERO`).
 */
export function orDomains(domains: readonly CrmLeadDomain[]): CrmLeadDomain {
  const operands = domains.flatMap((domain) => (domain.op === 'or' ? domain.operands : [domain]));
  if (operands.length === 1) {
    return operands[0]!;
  }
  return { op: 'or', operands };
}

/** Odoo's empty list domain `[]` is TRUE: an AND with no operand. */
export function isTrueDomain(domain: CrmLeadDomain): boolean {
  return domain.op === 'and' && domain.operands.length === 0;
}
