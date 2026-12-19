// Pure ports of the website_mail is_follower controller decisions.
// Source: odoo-old/addons/website_mail/controllers/main.py (pinned
// 67611077d3ee)
//   WebsiteMail.is_follower      :59-91
//   WebsiteMail._get_user_partner :93-99
// The JSON-RPC route, session access, the sudo browse and the mail.followers
// _read_group SQL stay in the caller.

export interface UserPartnerValues {
  /** `request.env.user == request.env.website.user_id`: the public visitor. */
  readonly isPublicUser: boolean;
  /** `request.env.user.partner_id.id` for a logged-in user. */
  readonly userPartnerId: bigint;
  /** `request.session.get('partner_id')`; absent when the session has none. */
  readonly sessionPartnerId?: bigint | null;
}

/**
 * `_get_user_partner` (main.py:93-99): the logged-in user's partner, else the
 * partner stored in the session by an earlier follow, else none. Odoo tests
 * the session id for truthiness (`if pid := request.session.get(...)`), so a
 * falsy id (the empty recordset, 0) counts as none.
 */
export function resolveUserPartner(values: UserPartnerValues): bigint | null {
  if (!values.isPublicUser) {
    return values.userPartnerId;
  }
  if (!values.sessionPartnerId) {
    return null;
  }
  return values.sessionPartnerId;
}

export interface EffectivePartner {
  readonly id: bigint;
  /** `res.partner.email`; the rewrite Char is a string, empty when unset. */
  readonly email: string;
}

export interface FollowerInfoValues {
  readonly isPublicUser: boolean;
  /** The effective partner, or `null` when there is none. */
  readonly partner: EffectivePartner | null;
}

export interface FollowerInfo {
  /** Odoo key `is_user`: the request user is not the website public user. */
  readonly is_user: boolean;
  /** Odoo key `email`: the effective partner's address, or `""`. */
  readonly email: string;
}

/**
 * The first element of the route result (main.py:88-91):
 * `{'is_user': request.env.user != public_user, 'email': partner.email if
 * partner else ""}`. The key names are kept because the follow interaction
 * reads them (`static/src/interactions/follow.js`).
 */
export function computeFollowerInfo(values: FollowerInfoValues): FollowerInfo {
  return {
    is_user: !values.isPublicUser,
    email: values.partner ? values.partner.email : '',
  };
}

/** One `mail.followers` row, reduced to the grouped fields. */
export interface FollowerRow {
  readonly resModel: string;
  readonly resId: bigint;
  readonly partnerId: bigint;
}

/**
 * The `res` half of the route result (main.py:75-86): for each requested
 * model, the record ids followed by `partnerId`. The source reads
 * `mail.followers` with sudo and the domain
 * `[('res_model', '=', model), ('res_id', 'in', records[model]),
 * ('partner_id', '=', partner.id)]`, grouped by `res_id`; the port applies
 * that whole domain to already-fetched rows. `_read_group` returns one row per
 * res_id, so duplicates collapse. The result is a `defaultdict(list)`: every
 * requested model is present, with an empty list when nothing matched, and
 * with no partner the loop is skipped and the result is empty. The SQL, the
 * sudo and the JSON serialization are the caller's.
 */
export function collectFollowerResIds(
  records: Readonly<Record<string, readonly bigint[]>>,
  rows: readonly FollowerRow[],
  partnerId: bigint | null,
): Record<string, bigint[]> {
  const result: Record<string, bigint[]> = {};
  if (!partnerId) {
    return result;
  }
  for (const model of Object.keys(records)) {
    const resIds = records[model] ?? [];
    const seen = new Set<bigint>();
    const matched: bigint[] = [];
    for (const row of rows) {
      if (
        row.resModel === model &&
        row.partnerId === partnerId &&
        resIds.includes(row.resId) &&
        !seen.has(row.resId)
      ) {
        seen.add(row.resId);
        matched.push(row.resId);
      }
    }
    result[model] = matched;
  }
  return result;
}
