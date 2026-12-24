// Pure ports of recipient and opt-out decisions of mass_mailing.
// Source: odoo-old/addons/mass_mailing/models/
//   mailing.mailing._compute_recipients_count  mailing.py:546-560
//   mailing.mailing._get_remaining_recipients  mailing.py:1053-1062
//   mailing.mailing._get_recipient_base_url    mailing.py:1064-1072
//   mailing.mailing._get_link_tracker_values   mailing.py:986-999
//   mailing.mailing._get_mass_mailing_context  mailing.py:1023-1027
//   mailing.list._mailing_get_opt_out_list     mailing_list.py:430-443
//   mailing.mailing._get_seen_list             mailing.py:1001-1018 (the set part)
// Searches and recordsets stay with the caller.

/** `_compute_recipients_count` (mailing.py:546-560). */
export function computeRecipientsCount(input: {
  /** The stored mailing_domain string; empty means unset. */
  mailingDomain: string;
  /** search_count of the domain, supplied by the caller. */
  domainCount: number;
  /** contact_count of each selected mailing list. */
  contactListContactCounts: readonly number[];
}): number {
  if (input.mailingDomain) {
    return input.domainCount;
  }
  if (input.contactListContactCounts.length > 0) {
    return input.contactListContactCounts.reduce((sum, count) => sum + count, 0);
  }
  return 0;
}

/** `_get_remaining_recipients` (mailing.py:1053-1062): domain recipients not already traced. */
export function computeRemainingRecipients(
  resIds: readonly number[],
  doneResIds: ReadonlySet<number>,
): number[] {
  return resIds.filter((resId) => !doneResIds.has(resId));
}

/**
 * `mailing.list._mailing_get_opt_out_list` (mailing_list.py:430-443):
 * emails opted out of every list they appear in. A contact opted in on one
 * list still receives the mailing.
 */
export function computeOptOutEmails(
  subscriptions: readonly { emailNormalized: string | false | null; optOut: boolean }[],
): Set<string> {
  const optOut = new Set<string>();
  const optIn = new Set<string>();
  for (const subscription of subscriptions) {
    if (!subscription.emailNormalized) {
      continue;
    }
    if (subscription.optOut) {
      optOut.add(subscription.emailNormalized);
    } else {
      optIn.add(subscription.emailNormalized);
    }
  }
  return new Set([...optOut].filter((email) => !optIn.has(email)));
}

/** The set built by `_get_seen_list` from the SQL rows (mailing.py:1014-1018). */
export function computeSeenEmails(rows: readonly (string | null)[]): Set<string> {
  const seen = new Set<string>();
  for (const row of rows) {
    if (row !== null) {
      seen.add(row);
    }
  }
  return seen;
}

export interface LinkTrackerValues {
  readonly mass_mailing_id: number;
  readonly utm_reference: string;
  readonly campaign_id?: number;
  readonly source_id?: number;
  readonly medium_id?: number;
}

/** `_get_link_tracker_values` (mailing.py:986-999). */
export function computeLinkTrackerValues(input: {
  mailingId: number;
  mailingModel: string;
  campaignId: number | false | null;
  sourceId: number | false | null;
  mediumId: number | false | null;
}): LinkTrackerValues {
  const values: {
    mass_mailing_id: number;
    utm_reference: string;
    campaign_id?: number;
    source_id?: number;
    medium_id?: number;
  } = {
    mass_mailing_id: input.mailingId,
    utm_reference: `${input.mailingModel},${input.mailingId}`,
  };
  if (input.campaignId) {
    values.campaign_id = input.campaignId;
  }
  if (input.sourceId) {
    values.source_id = input.sourceId;
  }
  if (input.mediumId) {
    values.medium_id = input.mediumId;
  }
  return values;
}

/** `_get_mass_mailing_context` (mailing.py:1023-1027). */
export function computeMassMailingContext(linkTrackerValues: LinkTrackerValues): {
  post_convert_links: LinkTrackerValues;
} {
  return { post_convert_links: linkTrackerValues };
}

/**
 * `_get_recipient_base_url` (mailing.py:1064-1072): a recipient record in the
 * context wins, but only a record (never a plain RPC value). The caller passes
 * its base URL when `mailing_recipient_record` is a record, null otherwise.
 */
export function computeRecipientBaseUrl(input: {
  contextRecipientBaseUrl: string | null;
  mailingBaseUrl: string;
}): string {
  return input.contextRecipientBaseUrl ?? input.mailingBaseUrl;
}
