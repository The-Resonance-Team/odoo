// Pure port of Odoo 20 mail.followers behavior.
// Source: odoo-old/addons/mail/models/mail_followers.py (pinned 67611077d3ee).
// Recordsets, ORM context, SQL and DML stay in the caller: these functions
// only decide a value, build a plain structure or select rows.

/** A `mail.followers` row, already fetched with its aggregated subtype ids. */
export interface FollowerRow {
  readonly followerId: bigint;
  readonly resModel: string;
  readonly resId: bigint;
  readonly partnerId: bigint;
  readonly subtypeIds: readonly bigint[];
}

export interface FollowerDisplayNameValues {
  /** `partner_id.display_name`, already resolved (the source reads it with sudo). */
  readonly partnerDisplayName?: string | null;
}

/**
 * `MailFollowers._compute_display_name` (mail_followers.py:44-49): a follower
 * displays its partner's display name, read with sudo. `partner_id` is
 * required, so the missing-partner branch is only defensive and yields the
 * Char default.
 */
export function computeFollowerDisplayName(values: FollowerDisplayNameValues): string {
  return values.partnerDisplayName ?? '';
}

/** A `res.partner` row, reduced to the fields the follower code reads. */
export interface FollowerPartner {
  readonly id: bigint;
  /** `res.partner.active`. */
  readonly active?: boolean | null;
  /** `res.partner.partner_share`. */
  readonly partnerShare?: boolean | null;
}

/**
 * The partner filter of `message_subscribe` (mail_thread.py:4900-4902):
 * `[('id', 'in', partner_ids), ('active', '=', True)]`. Inactive and private
 * addresses are dropped. The source search orders by `res.partner` `_order`;
 * the port keeps the input order, which is not significant because
 * `_add_followers` iterates `set(partner_ids)`.
 */
export function filterActivePartnerIds(
  partners: readonly FollowerPartner[],
  partnerIds: readonly bigint[],
): bigint[] {
  const wanted = new Set(partnerIds);
  const seen = new Set<bigint>();
  const ids: bigint[] = [];
  for (const partner of partners) {
    if (partner.active === true && wanted.has(partner.id) && !seen.has(partner.id)) {
      seen.add(partner.id);
      ids.push(partner.id);
    }
  }
  return ids;
}

/** A `mail.message.subtype` row, reduced to the fields the follower code reads. */
export interface SubtypeRef {
  readonly id: bigint;
  /** `res_model`; unset (NULL) means generic, applying to every model. */
  readonly resModel?: string | null;
  /** `default`: activated by default when subscribing. */
  readonly isDefault?: boolean | null;
  /** `internal`: only visible to employees. */
  readonly internal?: boolean | null;
}

export interface SubtypeDefaults {
  readonly allIds: readonly bigint[];
  readonly internalIds: readonly bigint[];
  readonly externalIds: readonly bigint[];
}

/**
 * `mail.message.subtype.default_subtypes` (mail_message_subtype.py:88-92)
 * over `_default_subtypes` (:95-101): the subtypes with `default = True`
 * whose model is the record's model or generic, split into internal ones and
 * the rest (external). The caller supplies the rows in Odoo's order
 * (`sequence, id`); the port preserves the given order.
 */
export function computeDefaultSubtypes(
  subtypes: readonly SubtypeRef[],
  modelName: string,
): SubtypeDefaults {
  const matching = subtypes.filter(
    (subtype) =>
      subtype.isDefault === true && (subtype.resModel == null || subtype.resModel === modelName),
  );
  return {
    allIds: matching.map((subtype) => subtype.id),
    internalIds: matching.filter((subtype) => subtype.internal === true).map((s) => s.id),
    externalIds: matching.filter((subtype) => subtype.internal !== true).map((s) => s.id),
  };
}

/**
 * `_add_default_followers`'s customer resolution (mail_followers.py:457-458):
 * a known customer list is kept as given; otherwise a partner of the ids is a
 * customer when `partner_share = True` (the SQL comparison excludes NULL).
 */
export function resolveCustomerIds(
  partnerIds: readonly bigint[],
  partners: readonly FollowerPartner[],
  customerIds?: readonly bigint[] | null,
): bigint[] {
  if (customerIds != null) {
    return [...customerIds];
  }
  const wanted = new Set(partnerIds);
  const ids: bigint[] = [];
  for (const partner of partners) {
    if (partner.partnerShare === true && wanted.has(partner.id) && !ids.includes(partner.id)) {
      ids.push(partner.id);
    }
  }
  return ids;
}

/**
 * `_add_default_followers` (mail_followers.py:453-462): every partner follows
 * the external subtypes when it is a customer, the default subtypes
 * otherwise. Duplicate partner ids collapse to one entry because the source
 * builds a dict keyed by partner id.
 */
export function computeDefaultFollowerSubtypes(
  partnerIds: readonly bigint[],
  customerIds: readonly bigint[],
  defaults: SubtypeDefaults,
): Map<bigint, readonly bigint[]> {
  const customers = new Set(customerIds);
  const subtypes = new Map<bigint, readonly bigint[]>();
  for (const partnerId of partnerIds) {
    subtypes.set(partnerId, customers.has(partnerId) ? defaults.externalIds : defaults.allIds);
  }
  return subtypes;
}

/** A document the follower rows are restricted to: `(res_model, res_ids)`. */
export interface DocumentRef {
  readonly resModel: string;
  readonly resIds: readonly bigint[];
}

/**
 * The row filter of `_get_subscription_data` (mail_followers.py:351-399):
 * rows of the given documents, limited to `partnerIds` when it is given. An
 * empty array reproduces the source's `pids is not None` branch,
 * `partner_id IS NULL`, which matches no required partner; `undefined` or
 * `null` means no partner filter at all. The subtype join is storage; each
 * row already carries its aggregated subtype ids.
 */
export function matchSubscriptionData(
  rows: readonly FollowerRow[],
  docData: readonly DocumentRef[],
  partnerIds?: readonly bigint[] | null,
): FollowerRow[] {
  return rows.filter((row) => {
    const inDocuments = docData.some(
      (doc) => doc.resModel === row.resModel && doc.resIds.includes(row.resId),
    );
    if (!inDocuments) {
      return false;
    }
    if (partnerIds == null) {
      return true;
    }
    if (partnerIds.length === 0) {
      return false;
    }
    return partnerIds.includes(row.partnerId);
  });
}
