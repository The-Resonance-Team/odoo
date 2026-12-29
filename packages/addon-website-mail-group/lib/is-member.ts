// Pure ports of the website_mail_group /group/is_member controller decisions.
// Source: odoo-old/addons/website_mail_group/controllers/main.py (pinned
// 67611077d3ee)
//   WebsiteMailGroup.group_is_member :11-42
// The JSON-RPC route, ORM browse/exists/sudo/has_access, the HMAC token
// generation (_generate_group_access_token), the public-user check and the
// mail.group.member lookup (_find_member) stay in the caller.

/** The JSON-RPC route handled by the controller (main.py:11). */
export const GROUP_IS_MEMBER_ROUTE = '/group/is_member';

/**
 * `int(group_id)` with the route default `group_id=0` (main.py:12, 14):
 * the controller coerces the id to an integer before browsing. Non-integer or
 * missing values fall back to 0, which cannot match an existing group.
 */
export function normalizeGroupId(groupId: unknown): number {
  if (typeof groupId === 'number' && Number.isInteger(groupId)) {
    return groupId;
  }
  if (typeof groupId === 'string' && groupId !== '') {
    const parsed = Number(groupId);
    if (Number.isInteger(parsed)) {
      return parsed;
    }
  }
  return 0;
}

/**
 * `token = kw.get('token')` then `if token and token != ...: return`
 * (main.py:20-23): a falsy token skips validation; a truthy token is rejected
 * when it does not match the group's generated access token.
 */
export function isGroupIsMemberTokenRejected(
  token: string | null | undefined,
  tokenMatches: boolean,
): boolean {
  return !!token && !tokenMatches;
}

/**
 * `if token: group = group.sudo()` (main.py:25-26): any truthy token (after
 * the equality check) escalates the group browse to sudo before the access
 * check.
 */
export function usesSudoForGroupIsMember(token: string | null | undefined): boolean {
  return !!token;
}

export interface GroupIsMemberIdentity {
  readonly email: string | null;
  readonly partnerId: bigint | null;
}

/**
 * The identity used for the member lookup (main.py:31-36): a logged-in user is
 * identified by their normalized email and partner id; a public visitor keeps
 * the request email and has no partner id.
 */
export function resolveGroupIsMemberIdentity(input: {
  readonly isPublicUser: boolean;
  readonly userEmailNormalized: string | null;
  readonly userPartnerId: bigint | null;
  readonly requestEmail: string | null;
}): GroupIsMemberIdentity {
  if (!input.isPublicUser) {
    return {
      email: input.userEmailNormalized,
      partnerId: input.userPartnerId,
    };
  }
  return {
    email: input.requestEmail,
    partnerId: null,
  };
}

export interface GroupIsMemberResult {
  readonly is_member: boolean;
  readonly email: string | null;
}

export interface GroupIsMemberMember {
  /** `member.email` (main.py:42). */
  readonly email: string | null;
}

export interface PlanGroupIsMemberInput {
  /** `group = ...browse(int(group_id)).exists()` (main.py:14-16). */
  readonly groupExists: boolean;
  /** The raw token from the request (main.py:20). */
  readonly token: string | null | undefined;
  /** `token == group._generate_group_access_token()` (main.py:22). */
  readonly tokenMatches: boolean;
  /** Result of `group.has_access('read')` in the (possibly sudo) context. */
  readonly hasReadAccess: boolean;
  /** `request.env.user._is_public()` (main.py:31). */
  readonly isPublicUser: boolean;
  /** `request.env.user.email_normalized` for a logged-in user. */
  readonly userEmailNormalized: string | null;
  /** `request.env.user.partner_id.id` for a logged-in user. */
  readonly userPartnerId: bigint | null;
  /** The `email` request parameter (main.py:12). */
  readonly requestEmail: string | null;
  /**
   * The member found by `group.sudo()._find_member(email, partner_id)`
   * (main.py:38). `null` means no member record.
   */
  readonly member: GroupIsMemberMember | null;
}

/**
 * `group_is_member` (main.py:12-42): returns `null` (Odoo's bare `return`)
 * when the group is missing, the token is invalid, or read access is denied.
 * Otherwise it resolves the lookup identity (logged-in user overrides the
 * email/partner; public keeps the request email and no partner), then returns
 * whether a member was found and the member's email (falling back to the
 * lookup email).
 */
export function planGroupIsMember(input: PlanGroupIsMemberInput): GroupIsMemberResult | null {
  if (!input.groupExists) {
    return null;
  }
  if (isGroupIsMemberTokenRejected(input.token, input.tokenMatches)) {
    return null;
  }
  if (!input.hasReadAccess) {
    return null;
  }

  const identity = resolveGroupIsMemberIdentity({
    isPublicUser: input.isPublicUser,
    userEmailNormalized: input.userEmailNormalized,
    userPartnerId: input.userPartnerId,
    requestEmail: input.requestEmail,
  });

  return {
    is_member: input.member !== null,
    email: input.member ? input.member.email : identity.email,
  };
}
