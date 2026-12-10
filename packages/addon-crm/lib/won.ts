// The "won writes 100%" rule shared by the stage-change, stage-won and
// action_set_won ports.
// Source: odoo-old/addons/crm/models/crm_lead.py:764-784 and :1057-1081,
// odoo-old/addons/crm/models/crm_stage.py:70-85.

/** A won stage or opportunity writes probability 100. */
export const WON_PROBABILITY = 100 as const;

export interface WonProbabilityValues {
  readonly probability: typeof WON_PROBABILITY;
  readonly automatedProbability: typeof WON_PROBABILITY;
}

/** The probability pair Odoo forces on a won lead. */
export function computeWonProbabilityValues(): WonProbabilityValues {
  return { probability: WON_PROBABILITY, automatedProbability: WON_PROBABILITY };
}
