// Pure helpers of Odoo 20 mail.thread's subscription path.
// Source: odoo-old/addons/mail/models/mail_thread.py (pinned 67611077d3ee)
// and the follower helpers it calls in mail_followers.py.
// Recordsets, access rights, ORM context, SQL and DML stay in the caller.

import type { FollowerRow } from './mail-followers';
import { matchSubscriptionData } from './mail-followers';

export interface SubscribeAccessValues {
  /** The thread record set is empty. */
  readonly hasRecords: boolean;
  readonly partnerIds?: readonly bigint[] | null;
  /** `env.user.partner_id.id`. */
  readonly currentPartnerId: bigint;
  /** `env.user._is_public()`. */
  readonly isPublicUser?: boolean;
  /** Whether `check_access('read')` raises for the current user. */
  readonly readAccessDenied?: boolean;
}

export interface SubscribeAccessDecision {
  /** `True` or `False` when the method returns early, otherwise null. */
  readonly earlyReturn: boolean | null;
  /** The partners passed on, before the inactive/private filter. */
  readonly partnerIds: readonly bigint[];
  /** `customer_ids` passed to `_message_subscribe`: [] when only the current user subscribes. */
  readonly customerIds: readonly bigint[] | null;
  /** The access mode checked on the thread. */
  readonly accessCheck: 'read' | 'write' | null;
  /** Whether the source searches active partners after this decision. */
  readonly filterActivePartners: boolean;
}

/**
 * The decision part of `message_subscribe` (mail_thread.py:4880-4904), before
 * the ORM searches:
 *
 * - no record set or no partner ids returns True (:4883-4884);
 * - adding only the current user as a public user returns False (:4890-4891);
 * - adding only the current user checks read access, and a denied read
 *   returns False (:4892-4896); every other case checks write access;
 * - `customer_ids` is [] when adding the current user, None otherwise
 *   (:4887-4888);
 * - inactive and private addresses are filtered only when not adding the
 *   current user (:4900-4902).
 *
 * Access to the thread and the user's public flag are values here, not ORM
 * calls. The follow-up search filter is `filterActivePartnerIds`
 * (mail-followers.ts).
 */
export function decideMessageSubscribe(values: SubscribeAccessValues): SubscribeAccessDecision {
  const partnerIds = values.partnerIds ?? [];
  if (!values.hasRecords || partnerIds.length === 0) {
    return {
      earlyReturn: true,
      partnerIds,
      customerIds: null,
      accessCheck: null,
      filterActivePartners: false,
    };
  }

  const addingCurrent = partnerIds.length === 1 && partnerIds[0] === values.currentPartnerId;
  const customerIds = addingCurrent ? [] : null;

  if (addingCurrent && values.isPublicUser === true) {
    return {
      earlyReturn: false,
      partnerIds,
      customerIds,
      accessCheck: null,
      filterActivePartners: false,
    };
  }

  const accessCheck = addingCurrent ? 'read' : 'write';
  if (addingCurrent && values.readAccessDenied === true) {
    return {
      earlyReturn: false,
      partnerIds,
      customerIds,
      accessCheck,
      filterActivePartners: false,
    };
  }

  return {
    earlyReturn: null,
    partnerIds,
    customerIds,
    accessCheck,
    filterActivePartners: !addingCurrent,
  };
}

export type FollowerExistingPolicy = 'skip' | 'force' | 'replace' | 'update';

export interface FollowerSubtypeInputs {
  readonly resModel: string;
  readonly resIds: readonly bigint[];
  readonly partnerIds: readonly bigint[];
  /** Explicit subtypes: one list for every partner. Absent (or empty) means defaults. */
  readonly subtypeIds?: readonly bigint[] | null;
  /** `subtypes` dict of `_insert_followers`, keyed by partner id. */
  readonly subtypes?: ReadonlyMap<bigint, readonly bigint[]>;
  readonly customerIds?: readonly bigint[] | null;
  readonly checkExisting?: boolean;
  readonly existingPolicy?: FollowerExistingPolicy;
}

export interface FollowerSubtypePlan {
  /** Call `_add_default_followers` instead of `_add_followers`. */
  readonly useDefaults: boolean;
  /** See `_insert_followers` (mail_followers.py:405-437). */
  readonly checkExisting: boolean;
  readonly existingPolicy: FollowerExistingPolicy;
  readonly customerIds: readonly bigint[] | null;
  readonly subtypes: ReadonlyMap<bigint, readonly bigint[]>;
}

/**
 * `_message_subscribe` (mail_thread.py:4906-4933) selecting the
 * `_insert_followers` call: with no explicit subtypes only missing followers
 * are added with default subtypes (`skip`); with explicit subtypes existing
 * followers are replaced (`replace`). An empty record set returns True
 * (:4919-4920), represented by null.
 */
export function planMessageSubscribeFollowerInsert(
  values: FollowerSubtypeInputs,
): FollowerSubtypePlan | null {
  if (values.resIds.length === 0) {
    return null;
  }
  const useDefaults = !values.subtypeIds || values.subtypeIds.length === 0;
  const subtypes = new Map<bigint, readonly bigint[]>();
  if (useDefaults) {
    if (values.subtypes) {
      for (const [partnerId, subtypeIds] of values.subtypes) {
        subtypes.set(partnerId, subtypeIds);
      }
    }
  } else {
    for (const partnerId of values.partnerIds) {
      subtypes.set(partnerId, values.subtypeIds ?? []);
    }
  }
  return {
    useDefaults,
    checkExisting: true,
    existingPolicy: useDefaults ? 'skip' : 'replace',
    customerIds: values.customerIds ?? null,
    subtypes,
  };
}

export interface FollowerCreationValues {
  readonly resModel: string;
  readonly resId: bigint;
  readonly partnerId: bigint;
  readonly subtypeIds: readonly bigint[];
}

export interface FollowerUpdateValues {
  readonly followerId: bigint;
  readonly linkSubtypeIds: readonly bigint[];
  readonly unlinkSubtypeIds: readonly bigint[];
}

export interface FollowerDiffResult {
  /** New follower rows, keyed by document id, in the source's partner-set order. */
  readonly newFollowers: ReadonlyMap<bigint, readonly FollowerCreationValues[]>;
  /** Subtype changes on existing followers, keyed by follower id. */
  readonly updates: ReadonlyMap<bigint, FollowerUpdateValues>;
}

/**
 * `_add_followers` (mail_followers.py:464-524): for each document id and each
 * partner of `set(partner_ids)`, a missing follower is created with the
 * partner's subtypes; an existing one is only touched under the `replace` or
 * `update` policies, linking the new subtypes and, for `replace`, unlinking
 * the old ones. A `force` policy unlinks the existing followers first (:500-501),
 * so every partner is re-created. With an empty document list the source uses
 * the `[0]` placeholder id (:490).
 */
export function computeFollowerDiff(
  values: FollowerSubtypeInputs,
  existingRows: readonly FollowerRow[] = [],
): FollowerDiffResult {
  const resIds = values.resIds.length > 0 ? values.resIds : [0n];
  const partnerIds = [...new Set(values.partnerIds)];
  const existingPolicy = values.existingPolicy ?? 'skip';
  const checkExisting = values.checkExisting ?? false;

  const existing: FollowerRow[] = [];
  if (checkExisting && values.resIds.length > 0) {
    existing.push(
      ...matchSubscriptionData(
        existingRows,
        [{ resModel: values.resModel, resIds: values.resIds }],
        values.partnerIds.length > 0 ? values.partnerIds : null,
      ),
    );
  }

  const force = checkExisting && existingPolicy === 'force';
  const followedPartners = new Map<bigint, Set<bigint>>();
  for (const resId of resIds) {
    followedPartners.set(resId, new Set());
  }
  if (!force) {
    for (const row of existing) {
      followedPartners.get(row.resId)?.add(row.partnerId);
    }
  }

  const newFollowers = new Map<bigint, FollowerCreationValues[]>();
  const updates = new Map<bigint, FollowerUpdateValues>();
  for (const resId of resIds) {
    const followed = followedPartners.get(resId) ?? new Set<bigint>();
    for (const partnerId of partnerIds) {
      const subtypeIds = values.subtypes?.get(partnerId) ?? [];
      if (!followed.has(partnerId)) {
        const rows = newFollowers.get(resId) ?? [];
        rows.push({ resModel: values.resModel, resId, partnerId, subtypeIds });
        newFollowers.set(resId, rows);
        continue;
      }
      if (existingPolicy !== 'replace' && existingPolicy !== 'update') {
        continue;
      }
      const row = existing.find(
        (candidate) => candidate.resId === resId && candidate.partnerId === partnerId,
      );
      const followerId = row?.followerId ?? null;
      const oldSubtypeIds = row?.subtypeIds ?? [];
      const linkSubtypeIds =
        followerId != null ? subtypeIds.filter((id) => !oldSubtypeIds.includes(id)) : [];
      const unlinkSubtypeIds =
        followerId != null && existingPolicy === 'replace'
          ? oldSubtypeIds.filter((id) => !subtypeIds.includes(id))
          : [];
      if (followerId != null && (linkSubtypeIds.length > 0 || unlinkSubtypeIds.length > 0)) {
        updates.set(followerId, { followerId, linkSubtypeIds, unlinkSubtypeIds });
      }
    }
  }
  return { newFollowers, updates };
}

/**
 * The rows `message_unsubscribe` deletes (mail_thread.py:4935-4951): followers
 * of the records for the given partners. The access checks that precede the
 * search (:4943-4946) are ORM security, not ported here.
 */
export function selectFollowersToUnlink(
  rows: readonly FollowerRow[],
  resModel: string,
  resIds: readonly bigint[],
  partnerIds: readonly bigint[],
): FollowerRow[] {
  const partners = new Set(partnerIds);
  return rows.filter(
    (row) => row.resModel === resModel && resIds.includes(row.resId) && partners.has(row.partnerId),
  );
}
