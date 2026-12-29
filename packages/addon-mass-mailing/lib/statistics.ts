// Pure ports of the mass_mailing statistics computes and Odoo's float_round.
// Source: odoo-old/addons/mass_mailing/models/
//   mailing.mailing._compute_statistics          mailing.py:324-369
//   mailing.mailing._compute_clicks_ratio         mailing.py:310-322
//   utm.campaign._compute_statistics              utm_campaign.py:68-120
//   mailing.contact._compute_statistics           mailing_contact.py:137-160
//   mailing.contact._compute_clicks_ratio         mailing_contact.py:123-135
//   mailing.list._compute_mailing_list_statistics mailing_list.py:64-111
// and odoo-old/odoo/tools/float_utils.py float_round:121-...

/**
 * Odoo `float_round(value, precision_digits, rounding_method='HALF-UP')`:
 * normalize, add a magnitude-scaled epsilon so binary ties round away from
 * zero, round, and denormalize.
 */
export function floatRound(value: number, precisionDigits: number): number {
  if (value === 0) {
    return 0;
  }
  let roundingFactor = 10 ** -precisionDigits;
  let normalize = (val: number): number => val / roundingFactor;
  let denormalize = (val: number): number => val * roundingFactor;
  if (roundingFactor < 1) {
    roundingFactor = 1 / roundingFactor;
    [normalize, denormalize] = [denormalize, normalize];
  }
  const normalized = normalize(value);
  const epsilonMagnitude = Math.log2(Math.abs(normalized));
  const epsilon = 2 ** (epsilonMagnitude - 50);
  const shifted = normalized + Math.sign(normalized) * epsilon;
  const rounded = Math.sign(shifted) * Math.round(Math.abs(shifted));
  return denormalize(rounded);
}

export interface TraceStatusCounts {
  readonly [status: string]: number | undefined;
}

export interface MailStatisticsCounts extends TraceStatusCounts {
  /** Aggregate `links_click_datetime:count` per mailing. */
  readonly linksClickDatetime?: number;
  /** Aggregate `sent_datetime:count` per mailing. */
  readonly sentDatetime?: number;
}

export interface MailingStatistics {
  readonly scheduled: number;
  readonly expected: number;
  readonly canceled: number;
  readonly pending: number;
  readonly delivered: number;
  readonly opened: number;
  readonly replied: number;
  readonly bounced: number;
  readonly failed: number;
  readonly clicked: number;
  readonly sent: number;
  readonly canceledRatio: number;
  readonly receivedRatio: number;
  readonly openedRatio: number;
  readonly repliedRatio: number;
  readonly bouncedRatio: number;
}

/**
 * `mailing.mailing._compute_statistics` (mailing.py:324-369) for one
 * mailing. `counts` maps trace_status to its group count; missing statuses
 * count as zero like the defaultdict.
 */
export function computeMailingStatistics(counts: MailStatisticsCounts): MailingStatistics {
  const line = (status: string): number => counts[status] ?? 0;
  const linksClickDatetime = counts.linksClickDatetime ?? 0;
  const sentDatetime = counts.sentDatetime ?? 0;
  const expectedCount = Object.entries(counts)
    .filter(([key]) => key !== 'linksClickDatetime' && key !== 'sentDatetime')
    .reduce((sum, [, count]) => sum + (count ?? 0), 0);

  const values = {
    scheduled: line('outgoing'),
    expected: expectedCount,
    canceled: line('cancel'),
    pending: line('pending'),
    delivered: line('sent') + line('open') + line('reply'),
    opened: line('open') + line('reply'),
    replied: line('reply'),
    bounced: line('bounce'),
    failed: line('error') + line('bounce'),
    clicked: linksClickDatetime,
    sent: sentDatetime,
  };
  const expected = values.expected || 1;
  const total = values.expected - values.canceled || 1;
  const totalNoError = values.expected - values.canceled - values.failed || 1;
  const totalSent = values.expected - values.canceled - values.failed + values.bounced || 1;
  return {
    ...values,
    canceledRatio: floatRound((100.0 * values.canceled) / expected, 2),
    receivedRatio: floatRound((100.0 * values.delivered) / total, 2),
    openedRatio: floatRound((100.0 * values.opened) / totalNoError, 2),
    repliedRatio: floatRound((100.0 * values.replied) / totalNoError, 2),
    bouncedRatio: floatRound((100.0 * values.bounced) / totalSent, 2),
  };
}

/** `_compute_clicks_ratio` (mailing.py:310-322): clicks over mails, 0 when no mail. */
export function computeClicksRatio(nbMails: number, nbClicks: number): number {
  if (!nbMails) {
    return 0;
  }
  return floatRound((100 * nbClicks) / nbMails, 2);
}

export interface CampaignStatisticsCounts {
  readonly expected: number;
  readonly sent: number;
  readonly delivered: number;
  readonly open: number;
  readonly reply: number;
  readonly bounce: number;
  readonly cancel: number;
}

export interface CampaignStatistics {
  readonly receivedRatio: number;
  readonly openedRatio: number;
  readonly repliedRatio: number;
  readonly bouncedRatio: number;
}

/** `utm.campaign._compute_statistics` (utm_campaign.py:68-120) for one campaign. */
export function computeCampaignStatistics(
  stats: CampaignStatisticsCounts | null,
): CampaignStatistics {
  if (!stats) {
    return { receivedRatio: 0, openedRatio: 0, repliedRatio: 0, bouncedRatio: 0 };
  }
  const total = stats.expected - stats.cancel || 1;
  const delivered = stats.sent - stats.bounce;
  return {
    receivedRatio: floatRound((100.0 * delivered) / total, 2),
    openedRatio: floatRound((100.0 * stats.open) / total, 2),
    repliedRatio: floatRound((100.0 * stats.reply) / total, 2),
    bouncedRatio: floatRound((100.0 * stats.bounce) / total, 2),
  };
}

export interface ContactStatistics {
  readonly mailingCount: number;
  readonly receivedRatio: number;
  readonly openedRatio: number;
  readonly repliedRatio: number;
}

/** `mailing.contact._compute_statistics` (mailing_contact.py:137-160) for one contact. */
export function computeContactStatistics(counts: TraceStatusCounts): ContactStatistics {
  const line = (status: string): number => counts[status] ?? 0;
  const expected = Object.values<number | undefined>(counts).reduce<number>(
    (sum, count) => sum + (count ?? 0),
    0,
  );
  const delivered = line('sent') + line('open') + line('reply');
  const opened = line('open') + line('reply');
  const failed = line('error') + line('bounce');
  const total = expected - line('cancel') || 1;
  const totalNoError = expected - line('cancel') - failed || 1;
  return {
    mailingCount: delivered,
    receivedRatio: floatRound((100.0 * delivered) / total, 2),
    openedRatio: floatRound((100.0 * opened) / totalNoError, 2),
    repliedRatio: floatRound((100.0 * line('reply')) / totalNoError, 2),
  };
}

/** `mailing.contact._compute_clicks_ratio` (mailing_contact.py:123-135) for one contact. */
export function computeContactClicksRatio(nbTraces: number, nbClicks: number): number {
  return floatRound((100 * nbClicks) / (nbTraces || 1), 2);
}

export interface ListPercentages {
  readonly contactPctOptOut: number;
  readonly contactPctBlacklisted: number;
  readonly contactPctBounce: number;
}

/** `mailing.list._compute_mailing_list_statistics` percentages (mailing_list.py:95-111). */
export function computeListPercentages(input: {
  contactCount: number;
  contactCountOptOut: number;
  contactCountBlacklisted: number;
  bounceCount: number;
}): ListPercentages {
  if (input.contactCount === 0) {
    return { contactPctOptOut: 0, contactPctBlacklisted: 0, contactPctBounce: 0 };
  }
  return {
    contactPctOptOut: (100 * input.contactCountOptOut) / input.contactCount,
    contactPctBlacklisted: (100 * input.contactCountBlacklisted) / input.contactCount,
    contactPctBounce: (100 * input.bounceCount) / input.contactCount,
  };
}
