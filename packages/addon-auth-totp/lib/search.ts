// The totp_enabled search decision of Odoo 20 auth_totp.
// Source: odoo-old/addons/auth_totp/models/res_users.py:233-242
// (pinned 67611077d3ee)
//
// Odoo returns NotImplemented, a Domain.TRUE or a custom SQL domain on
// res_users.totp_secret. The port returns the decision; the caller builds and
// executes the domain/SQL.

export type TotpEnableSearchDomain =
  | { readonly kind: 'not-implemented' }
  | { readonly kind: 'all' }
  | { readonly kind: 'secret-present'; readonly userId: number | null };

export interface TotpEnableSearchInput {
  readonly operator: string;
  readonly value: readonly unknown[];
  /** env.su. */
  readonly isSuperuser: boolean;
  /** env.user.has_group('base.group_erp_manager'). */
  readonly hasErpManagerGroup: boolean;
  readonly uid: number;
}

/** Python's `needle in haystack` for booleans: 1 equals True and 0 equals False. */
function pythonBooleanIn(values: readonly unknown[], needle: boolean): boolean {
  return values.some((value) => value === needle || value === (needle ? 1 : 0));
}

/**
 * _totp_enable_search (res_users.py:233-242): 'in' is the only implemented
 * operator; asking for both states matches everything; otherwise users with a
 * non-empty secret match, restricted to the current user without access.
 */
export function totpEnableSearchDomain(input: TotpEnableSearchInput): TotpEnableSearchDomain {
  if (input.operator !== 'in') {
    return { kind: 'not-implemented' };
  }
  if (pythonBooleanIn(input.value, true) && pythonBooleanIn(input.value, false)) {
    return { kind: 'all' };
  }
  const hasAccess = input.isSuperuser || input.hasErpManagerGroup;
  return { kind: 'secret-present', userId: hasAccess ? null : input.uid };
}
