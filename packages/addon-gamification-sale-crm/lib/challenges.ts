// gamification.challenge and gamification.challenge.line records of
// gamification_sale_crm (odoo-old/addons/gamification_sale_crm/data/gamification_sale_crm_data.xml:148-190).
// The records are storage-backed; this port keeps their values and the user
// domain they encode, not the XML import. Values are the effective ones: the
// line sequence defaults to 1.

import type { Domain } from './domain';

/** gamification.challenge.period values used by this addon. */
export type ChallengePeriod = 'monthly';

/** gamification.challenge.visibility_mode values used by this addon. */
export type ChallengeVisibilityMode = 'ranking';

/** gamification.challenge.report_message_frequency values used by this addon. */
export type ReportMessageFrequency = 'weekly';

export interface Challenge {
  /** The data record's xmlid, gamification_sale_crm.<id>. */
  readonly xmlid: string;
  readonly name: string;
  readonly period: ChallengePeriod;
  readonly visibilityMode: ChallengeVisibilityMode;
  /**
   * The group the user_domain filters on
   * (all_group_ids in [ref('sales_team.group_sale_salesman')]). The group id
   * is resolved by the caller; buildChallengeUserDomain builds the domain.
   */
  readonly userGroup: string;
  readonly reportMessageFrequency: ReportMessageFrequency;
}

export const CRM_CHALLENGES: readonly Challenge[] = [
  {
    // :148-155
    xmlid: 'gamification_sale_crm.challenge_crm_sale',
    name: 'Monthly Sales Targets',
    period: 'monthly',
    visibilityMode: 'ranking',
    userGroup: 'sales_team.group_sale_salesman',
    reportMessageFrequency: 'weekly',
  },
  {
    // :156-164
    xmlid: 'gamification_sale_crm.challenge_crm_marketing',
    name: 'Lead Acquisition',
    period: 'monthly',
    visibilityMode: 'ranking',
    userGroup: 'sales_team.group_sale_salesman',
    reportMessageFrequency: 'weekly',
  },
];

export interface ChallengeLine {
  /** The data record's xmlid, gamification_sale_crm.<id>. */
  readonly xmlid: string;
  readonly challenge: string;
  readonly definition: string;
  readonly targetGoal: number;
  /** Effective value, after the 1 model default. */
  readonly sequence: number;
}

export const CRM_CHALLENGE_LINES: readonly ChallengeLine[] = [
  {
    // :165-171
    xmlid: 'gamification_sale_crm.line_crm_sale1',
    challenge: 'gamification_sale_crm.challenge_crm_sale',
    definition: 'gamification_sale_crm.definition_crm_tot_invoices',
    targetGoal: 20000,
    sequence: 1,
  },
  {
    // :172-177
    xmlid: 'gamification_sale_crm.line_crm_marketing1',
    challenge: 'gamification_sale_crm.challenge_crm_marketing',
    definition: 'gamification_sale_crm.definition_crm_nbr_new_leads',
    targetGoal: 7,
    sequence: 1,
  },
  {
    // :178-183
    xmlid: 'gamification_sale_crm.line_crm_marketing2',
    challenge: 'gamification_sale_crm.challenge_crm_marketing',
    definition: 'gamification_sale_crm.definition_crm_lead_delay_open',
    targetGoal: 15,
    sequence: 2,
  },
  {
    // :184-190
    xmlid: 'gamification_sale_crm.line_crm_marketing3',
    challenge: 'gamification_sale_crm.challenge_crm_marketing',
    definition: 'gamification_sale_crm.definition_crm_nbr_new_opportunities',
    targetGoal: 5,
    sequence: 3,
  },
];

/** The challenge with this xmlid, or null. */
export function findChallenge(xmlid: string): Challenge | null {
  return CRM_CHALLENGES.find((challenge) => challenge.xmlid === xmlid) ?? null;
}

/**
 * The challenge's lines in gamification.challenge.line _order
 * ("sequence, id"): sequence first, declaration order standing in for id.
 */
export function getChallengeLines(challengeXmlid: string): readonly ChallengeLine[] {
  return CRM_CHALLENGE_LINES.filter((line) => line.challenge === challengeXmlid).sort(
    (left, right) => left.sequence - right.sequence,
  );
}

/**
 * The challenge user_domain after Odoo resolves the group ref:
 * [('all_group_ids', 'in', [sales_team.group_sale_salesman id])].
 */
export function buildChallengeUserDomain(salesmanGroupId: number): Domain {
  return [['all_group_ids', 'in', [salesmanGroupId]]];
}
