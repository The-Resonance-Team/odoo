import type { AccountDefinition } from './bundle';
import type { ChartTemplateDefaults, TemplateRefModel } from './template-defaults';

/**
 * One company default after lookup against the chart bundle, in source order.
 * A literal stays a literal, a reference becomes the account row, and a
 * reference the bundle does not contain is reported instead of thrown so a
 * caller can warn and keep the existing value (the Odoo loader dereferences
 * with ref(..., raise_if_not_found=None) in company.py:535).
 */
export type ResolvedCompanyDefault =
  | { readonly field: string; readonly kind: 'literal'; readonly value: string }
  | {
      readonly field: string;
      readonly kind: 'account';
      readonly xmlid: string;
      readonly account: AccountDefinition;
    }
  | {
      readonly field: string;
      readonly kind: 'unresolved';
      readonly model: TemplateRefModel;
      readonly xmlid: string;
    };

/**
 * Resolves every company default of a chart template against an account
 * bundle. Pure: it reads no database and mutates nothing. The field order is
 * the source order of the template method.
 */
export function resolveCompanyDefaults(
  defaults: ChartTemplateDefaults,
  accounts: readonly AccountDefinition[],
): readonly ResolvedCompanyDefault[] {
  const byXmlid = new Map(accounts.map((row) => [row.xmlid, row] as const));
  return Object.entries(defaults.company).map(([field, value]): ResolvedCompanyDefault => {
    if (value.kind === 'literal') return { field, kind: 'literal', value: value.value };
    const account = byXmlid.get(value.xmlid);
    if (!account) return { field, kind: 'unresolved', model: value.model, xmlid: value.xmlid };
    return { field, kind: 'account', xmlid: value.xmlid, account };
  });
}
