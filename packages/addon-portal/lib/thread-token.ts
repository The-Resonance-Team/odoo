import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * `odoo.tools.consteq`, which is `hmac.compare_digest`
 * (odoo/tools/misc.py:1641). Lengths are compared first, then the bytes are
 * compared in constant time. Odoo compares Python strings, which must be
 * ASCII; this port compares their UTF-8 bytes.
 */
export function constantEquals(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left, 'utf8');
  const rightBytes = Buffer.from(right, 'utf8');
  if (leftBytes.length !== rightBytes.length) return false;
  return timingSafeEqual(leftBytes, rightBytes);
}

/** Python `repr` of a string literal, for the tuple signed by `_sign_token`. */
function pythonStringRepr(value: string): string {
  const hasSingle = value.includes("'");
  const hasDouble = value.includes('"');
  const quote = hasSingle && !hasDouble ? '"' : "'";
  let result = quote;
  for (const char of value) {
    if (char === '\\') result += '\\\\';
    else if (char === quote) result += `\\${quote}`;
    else if (char === '\n') result += '\\n';
    else if (char === '\r') result += '\\r';
    else if (char === '\t') result += '\\t';
    else if (char.codePointAt(0)! < 0x20 || char === '\x7f') {
      result += `\\x${char.codePointAt(0)!.toString(16).padStart(2, '0')}`;
    } else result += char;
  }
  return result + quote;
}

/** Python `repr` of a tuple of strings, integers and booleans. */
export function pythonTupleRepr(values: readonly (string | number | boolean)[]): string {
  const parts = values.map((value) => {
    if (typeof value === 'string') return pythonStringRepr(value);
    if (typeof value === 'boolean') return value ? 'True' : 'False';
    return String(value);
  });
  if (parts.length === 1) return `(${parts[0]},)`;
  return `(${parts.join(', ')})`;
}

/** Inputs of `_sign_token` (mail_thread.py:58-75). */
export interface SignTokenInput {
  /** `self.env.cr.dbname`. */
  readonly dbName: string;
  /** `ir.config_parameter` `database.secret`. */
  readonly secret: string;
  /** `self[self._mail_post_token_field]`; a Char is `false` when empty. */
  readonly tokenFieldValue: string | false | null;
  /** Partner id. */
  readonly pid: number;
}

/**
 * `_sign_token` (mail_thread.py:58-75): HMAC-SHA256 of the Python tuple
 * `(dbname, token, pid)` rendered with `repr`, keyed by the database secret,
 * hex-encoded. The field-existence check and `NotImplementedError` stay in
 * the caller.
 */
export function signToken(input: SignTokenInput): string {
  const token = input.tokenFieldValue || false;
  const signed = pythonTupleRepr([input.dbName, token, input.pid]);
  return createHmac('sha256', input.secret).update(signed, 'utf8').digest('hex');
}

/** Inputs of `validate_thread_with_hash_pid` (utils.py:6-14). */
export interface ThreadHashPidInput {
  readonly hash?: string | null;
  readonly pid?: number | string | null;
  /** `thread._sign_token(int(pid))`. */
  readonly threadSignToken?: string | null;
  /** `thread._portal_get_parent_hash_token(int(pid))`. */
  readonly parentSignToken?: string | null;
}

function toPid(pid: number | string): number {
  const value = typeof pid === 'number' ? Math.trunc(pid) : Number.parseInt(pid, 10);
  if (!Number.isInteger(value)) throw new Error(`invalid pid ${JSON.stringify(pid)}`);
  return value;
}

/**
 * `validate_thread_with_hash_pid` (utils.py:6-14): a missing hash or pid is
 * invalid; the hash may match the thread's own signature or its parent's.
 * `int(pid)` stays as in Odoo (a non-numeric pid is a caller error).
 */
export function validateThreadWithHashPid(input: ThreadHashPidInput): boolean {
  if (!input.hash || !input.pid) return false;
  // Odoo's int(pid): a non-numeric pid is a caller error.
  toPid(input.pid);
  if (constantEquals(input.hash, input.threadSignToken ?? '')) return true;
  const parent = input.parentSignToken;
  return Boolean(parent) && constantEquals(input.hash, parent!);
}

/**
 * `validate_thread_with_token` (utils.py:16-18): the token must be set and
 * equal to the thread's `_mail_post_token_field`. Odoo's `compare_digest`
 * raises when the field is `False`; this port treats `False` as the empty
 * string, documented as an intentional difference.
 */
export function validateThreadWithToken(
  token: string | null | undefined,
  threadTokenFieldValue: string | null | undefined,
): boolean {
  return Boolean(token) && constantEquals(token!, threadTokenFieldValue ?? '');
}

/** Inputs of `get_portal_partner` (utils.py:20-26). */
export interface PortalPartnerInput extends ThreadHashPidInput {
  readonly token?: string | null;
  readonly threadTokenFieldValue?: string | null;
  /** `thread._mail_get_partners()[thread.id]` ids. */
  readonly mailPartnerIds?: readonly number[];
}

/** The res.partner branch chosen by `get_portal_partner`. */
export type PortalPartner =
  | { readonly kind: 'partner'; readonly partnerId: number }
  | { readonly kind: 'mail-partner'; readonly partnerId: number }
  | { readonly kind: 'empty' };

/**
 * `get_portal_partner` (utils.py:20-26): a valid hash/pid pair identifies the
 * partner by pid (sudo), a valid token falls back to the first mail partner of
 * the thread, and otherwise Odoo returns the empty `res.partner` recordset.
 */
export function getPortalPartner(input: PortalPartnerInput): PortalPartner {
  if (validateThreadWithHashPid(input)) {
    return { kind: 'partner', partnerId: toPid(input.pid!) };
  }
  if (validateThreadWithToken(input.token, input.threadTokenFieldValue)) {
    const first = input.mailPartnerIds?.[0];
    if (first !== undefined) return { kind: 'mail-partner', partnerId: first };
  }
  return { kind: 'empty' };
}

/**
 * `_get_allowed_access_params` (mail_thread.py:86-88): the mail thread's
 * allowed parameters plus the portal `hash`, `pid` and `token`.
 */
export function getAllowedAccessParams(base: Iterable<string>): Set<string> {
  return new Set([...base, 'hash', 'pid', 'token']);
}

/** Inputs of `_get_thread_with_access` (mail_thread.py:90-96). */
export interface ThreadAccessInput extends ThreadHashPidInput {
  readonly threadId: number;
  /** Whether `super()._get_thread_with_access(...)` found the thread. */
  readonly hasBaseAccess: boolean;
  readonly token?: string | null;
  readonly threadTokenFieldValue?: string | null;
}

/** Result of `_get_thread_with_access`: the thread and whether it is sudo. */
export type ThreadAccess =
  | { readonly granted: true; readonly threadId: number; readonly sudo: boolean }
  | { readonly granted: false };

/**
 * `_get_thread_with_access` (mail_thread.py:90-96): the base access result
 * wins; otherwise the thread is browsed as sudo and returned only when the
 * hash/pid or the token validates.
 */
export function getThreadWithAccess(input: ThreadAccessInput): ThreadAccess {
  if (input.hasBaseAccess) return { granted: true, threadId: input.threadId, sudo: false };
  const valid =
    validateThreadWithHashPid(input) ||
    validateThreadWithToken(input.token, input.threadTokenFieldValue);
  if (valid) return { granted: true, threadId: input.threadId, sudo: true };
  return { granted: false };
}

/** One `_notify_get_recipients_groups` group: name, filter and attributes. */
export interface RecipientGroup {
  readonly name: string;
  readonly filter?: (partnerData: { readonly id: number }) => boolean;
  readonly attrs: Readonly<Record<string, unknown>>;
}

/** Inputs of the portal recipient group built by mail_thread.py:15-56. */
export interface PortalCustomerGroupInput {
  readonly customerId: number;
  /** `_notify_get_action_link('view', **params)` result. */
  readonly accessLink: string;
}

/**
 * The `portal_customer` group of `_notify_get_recipients_groups`
 * (mail_thread.py:24-42): it matches the customer partner and exposes the
 * access button URL.
 */
export function buildPortalCustomerGroup(input: PortalCustomerGroupInput): RecipientGroup {
  return {
    name: 'portal_customer',
    filter: (partnerData) => partnerData.id === input.customerId,
    attrs: {
      active: true,
      button_access: { url: input.accessLink },
      has_button_access: true,
    },
  };
}

/**
 * The portal-group activation of `_notify_get_recipients_groups`
 * (mail_thread.py:44-47). Odoo mutates the group in place and raises
 * `StopIteration` when no `portal` group exists; this port returns a new list
 * and throws an `Error` in that case.
 */
export function enablePortalRecipientGroup(groups: readonly RecipientGroup[]): RecipientGroup[] {
  let found = false;
  const result = groups.map((group) => {
    if (group.name !== 'portal') return group;
    found = true;
    return { ...group, attrs: { ...group.attrs, active: true, has_button_access: true } };
  });
  if (!found) throw new Error("no 'portal' recipient group");
  return result;
}

/** Inputs of the recipient-group plan (mail_thread.py:15-56). */
export interface NotifyRecipientsGroupsInput {
  readonly groups: readonly RecipientGroup[];
  /** Whether the thread is a `portal.mixin` instance (the `isinstance` check). */
  readonly portalEnabled: boolean;
  /** First `_mail_get_partners()` partner id, or null. */
  readonly customerId: number | null;
  /** Access link for the customer group, or null without a customer. */
  readonly accessLink: string | null;
}

/**
 * `_notify_get_recipients_groups` (mail_thread.py:15-56): prepend the
 * `portal_customer` group when a customer exists, and activate the portal
 * group. The token/signup-parameter computation and the `sudo` writes stay in
 * the caller; Odoo's early return for an empty recordset maps to
 * `portalEnabled: false` or empty groups.
 */
export function buildNotifyRecipientsGroups(input: NotifyRecipientsGroupsInput): RecipientGroup[] {
  if (!input.portalEnabled) return [...input.groups];
  const groups = enablePortalRecipientGroup(input.groups);
  if (input.customerId === null || input.accessLink === null) return groups;
  return [
    buildPortalCustomerGroup({ customerId: input.customerId, accessLink: input.accessLink }),
    ...groups,
  ];
}
