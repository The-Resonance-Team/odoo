// Pure ports of the A/B testing decisions of mass_mailing.
// Source: odoo-old/addons/mass_mailing/models/
//   mailing.mailing._compute_total                 mailing.py:303-308
//   mailing.mailing._get_recipients                mailing.py:1029-1047
//   mailing.mailing._get_ab_testing_winner_selection mailing.py:942-949
//   mailing.mailing._get_default_ab_testing_campaign_values mailing.py:951-962
//   mailing.mailing._compute_is_ab_test_sent       mailing.py:536-540
//   utm.campaign._compute_ab_testing_completed     utm_campaign.py:47-50
//   utm.campaign._compute_mailing_mail_count       utm_campaign.py:52-66
// Searches, random source seeding and record creation stay with the caller.

import { AB_TESTING_WINNER_SELECTION, selectionLabel } from './fields';

/** `int(x)` for a non-negative float: truncation. */
function pyInt(value: number): number {
  return Math.trunc(value);
}

/**
 * The number of recipients an A/B test version targets:
 * `max(int(contact_nbr / 100.0 * pc), 1)`, and 0 without contacts
 * (mailing.py:1039-1042).
 */
export function computeAbTestingSampleCount(contactNbr: number, abTestingPc: number): number {
  if (!contactNbr) {
    return 0;
  }
  return Math.max(pyInt((contactNbr / 100.0) * abTestingPc), 1);
}

/** `_compute_total` (mailing.py:303-308): the A/B share caps the recipient count. */
export function computeTotal(input: {
  total: number;
  abTestingEnabled: boolean;
  abTestingPc: number;
}): number {
  if (input.total && input.abTestingEnabled && input.abTestingPc < 100) {
    return Math.max(pyInt((input.total / 100.0) * input.abTestingPc), 1);
  }
  return input.total;
}

export interface AbTestingRecipientsInput {
  /** Ids matching the recipient domain. */
  readonly resIds: readonly number[];
  /** Recipients already reached by the campaign (utm_campaign._get_mailing_recipients). */
  readonly alreadyMailed: ReadonlySet<number>;
  readonly abTestingEnabled: boolean;
  readonly isWinnerMailing: boolean;
  readonly abTestingPc: number;
  /** `random.sample(items, count)`; Python seeds its own generator. */
  readonly sample: (items: readonly number[], count: number) => number[];
}

/**
 * `_get_recipients` random A/B fragment (mailing.py:1031-1047): only a
 * non-winner A/B version samples, from the recipients not yet mailed.
 */
export function selectAbTestingRecipients(input: AbTestingRecipientsInput): number[] {
  if (!input.abTestingEnabled || input.isWinnerMailing) {
    return [...input.resIds];
  }
  let topick = computeAbTestingSampleCount(input.resIds.length, input.abTestingPc);
  const remaining = [...new Set(input.resIds)].filter((id) => !input.alreadyMailed.has(id));
  if (topick > remaining.length || (remaining.length > 0 && topick === 0)) {
    topick = remaining.length;
  }
  return input.sample(
    [...remaining].sort((left, right) => left - right),
    topick,
  );
}

/** `_get_ab_testing_winner_selection` (mailing.py:942-949). */
export function getAbTestingWinnerSelection(selection: string): {
  value: string;
  description: string | false;
} {
  return { value: selection, description: selectionLabel(AB_TESTING_WINNER_SELECTION, selection) };
}

/** `_compute_ab_testing_completed` (utm_campaign.py:47-50). */
export function computeAbTestingCompleted(winnerMailingId: number | false | null): boolean {
  return Boolean(winnerMailingId);
}

/** `_compute_is_ab_test_sent` (mailing.py:536-540): any sibling already sent. */
export function computeIsAbTestingSent(siblingStates: readonly string[]): boolean {
  return siblingStates.some((state) => state === 'done');
}

export interface AbTestingCampaignValuesInput {
  readonly values?: {
    ab_testing_schedule_datetime?: string;
    ab_testing_winner_selection?: string;
    subject?: string;
    user_id?: number;
  };
  readonly mailing: {
    readonly ids: readonly number[];
    readonly mailingType: string;
    readonly abTestingScheduleDatetime: string | false;
    readonly abTestingWinnerSelection: string;
    readonly subject: string | false;
    readonly userId: number | false;
  };
  readonly currentUserId: number;
  /** `fields.Datetime.now()` rendered as Odoo would print it in the name. */
  readonly nowLabel: string;
}

export interface AbTestingCampaignValues {
  readonly ab_testing_schedule_datetime: string | false;
  readonly ab_testing_winner_selection: string;
  readonly mailing_mail_ids: number[];
  readonly name: string;
  readonly user_id: number;
}

/**
 * `_get_default_ab_testing_campaign_values` (mailing.py:951-962): requested
 * values win, then the mailing's, then the current user's.
 */
export function getDefaultAbTestingCampaignValues(
  input: AbTestingCampaignValuesInput,
): AbTestingCampaignValues {
  const values = input.values ?? {};
  const mailing = input.mailing;
  return {
    ab_testing_schedule_datetime:
      values.ab_testing_schedule_datetime || mailing.abTestingScheduleDatetime,
    ab_testing_winner_selection:
      values.ab_testing_winner_selection || mailing.abTestingWinnerSelection,
    mailing_mail_ids: mailing.mailingType === 'mail' ? [...mailing.ids] : [],
    name: `A/B Test: ${values.subject || mailing.subject || input.nowLabel}`,
    user_id: values.user_id || mailing.userId || input.currentUserId,
  };
}

/** Fields whose change recomputes the A/B description (mailing.py:542-544). */
export const AB_TESTING_DESCRIPTION_FIELDS: readonly string[] = [
  'ab_testing_enabled',
  'ab_testing_pc',
  'ab_testing_schedule_datetime',
  'ab_testing_winner_selection',
  'campaign_id',
];

export interface AbTestingWinnerMailing {
  readonly id: number;
  readonly state: string;
  readonly openedRatio: number;
  readonly clicksRatio: number;
  readonly repliedRatio: number;
}

export type AbTestingWinnerResult =
  | { kind: 'winner'; id: number }
  | { kind: 'error'; error: 'completed' | 'no-sent' | 'unknown-sort' };

/**
 * `action_send_winner_mailing` winner choice (mailing.py:888-913): a completed
 * campaign or a non-selection sort is an error; manual takes the first
 * mailing; the other selections sort the sent siblings by that ratio.
 */
export function selectAbTestingWinner(input: {
  mailings: readonly AbTestingWinnerMailing[];
  sortedBy: string;
  anyCompleted: boolean;
}): AbTestingWinnerResult {
  if (input.anyCompleted) {
    return { kind: 'error', error: 'completed' };
  }
  const first = input.mailings[0];
  if (!first) {
    return { kind: 'error', error: 'no-sent' };
  }
  if (input.sortedBy === 'manual') {
    return { kind: 'winner', id: first.id };
  }
  const ratioKeys: Record<string, keyof AbTestingWinnerMailing> = {
    opened_ratio: 'openedRatio',
    clicks_ratio: 'clicksRatio',
    replied_ratio: 'repliedRatio',
  };
  const ratioKey = ratioKeys[input.sortedBy];
  if (!ratioKey) {
    return { kind: 'error', error: 'unknown-sort' };
  }
  const sent = input.mailings.filter((mailing) => mailing.state === 'done');
  if (sent.length === 0) {
    return { kind: 'error', error: 'no-sent' };
  }
  const sorted = [...sent].sort((left, right) => Number(right[ratioKey]) - Number(left[ratioKey]));
  return { kind: 'winner', id: sorted[0].id };
}

export interface MailingCountGroup {
  readonly campaignId: number;
  readonly abTestingEnabled: boolean;
  readonly count: number;
}

/** `utm.campaign._compute_mailing_mail_count` (utm_campaign.py:52-66) aggregation. */
export function aggregateMailingCounts(
  groups: readonly MailingCountGroup[],
): Map<number, { mailingMailCount: number; abTestingMailingsCount: number }> {
  const result = new Map<number, { mailingMailCount: number; abTestingMailingsCount: number }>();
  for (const group of groups) {
    const entry = result.get(group.campaignId) ?? {
      mailingMailCount: 0,
      abTestingMailingsCount: 0,
    };
    entry.mailingMailCount += group.count;
    if (group.abTestingEnabled) {
      entry.abTestingMailingsCount += group.count;
    }
    result.set(group.campaignId, entry);
  }
  return result;
}
