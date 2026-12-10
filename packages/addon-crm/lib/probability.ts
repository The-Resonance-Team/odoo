// Pure ports of crm.lead probability computes.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   _compute_is_automated_probability :501-506
//   _compute_probabilities           :508-516
//   _compute_won_status              :562-570
// The naive Bayes probability itself is in ./scoring.

import { compareCurrencyAmounts } from '@odoo/pkg-currency';

// float_compare at precision_digits 2 is the same as precision_rounding 0.01.
const PROBABILITY_ROUNDING = 0.01;

export interface AutomatedProbabilityInput {
  /** `probability`; Odoo floats default to 0 when unset. */
  readonly probability: number | null;
  /** `automated_probability`; Odoo floats default to 0 when unset. */
  readonly automatedProbability: number | null;
}

/**
 * `_compute_is_automated_probability` (crm_lead.py:501-506): the probability
 * is automated when it equals the automated one at two decimals.
 */
export function computeIsAutomatedProbability(input: AutomatedProbabilityInput): boolean {
  const left = input.probability ?? 0;
  const right = input.automatedProbability ?? 0;
  return compareCurrencyAmounts(left, right, PROBABILITY_ROUNDING) === 0;
}

export interface ProbabilityLead {
  readonly id: number;
  readonly active: boolean;
  /** `is_automated_probability` of the lead, from computeIsAutomatedProbability. */
  readonly isAutomatedProbability: boolean;
}

export interface ProbabilityUpdate {
  readonly id: number;
  readonly automatedProbability: number;
  /** Written only when the lead's probability was automated. */
  readonly probability?: number;
}

export interface ProbabilityUpdateInput {
  readonly leads: readonly ProbabilityLead[];
  /** `_pls_get_naive_bayes_probabilities` result, by lead id. */
  readonly leadProbabilities: ReadonlyMap<number, number>;
}

/**
 * `_compute_probabilities` (crm_lead.py:508-516): every lead with a computed
 * probability stores it as automated; an active lead whose probability was
 * automated also gets the manual `probability` aligned. A manually
 * overridden probability is kept.
 */
export function computeProbabilityUpdates(input: ProbabilityUpdateInput): ProbabilityUpdate[] {
  const updates: ProbabilityUpdate[] = [];
  for (const lead of input.leads) {
    const automatedProbability = input.leadProbabilities.get(lead.id);
    if (automatedProbability === undefined) continue;
    const wasAutomated = lead.active && lead.isAutomatedProbability;
    updates.push({
      id: lead.id,
      automatedProbability,
      ...(wasAutomated ? { probability: automatedProbability } : {}),
    });
  }
  return updates;
}

export type WonStatus = 'won' | 'lost' | 'pending';

export interface WonStatusInput {
  readonly active: boolean;
  readonly probability: number | null;
  readonly stageIsWon: boolean;
}

/**
 * `_compute_won_status` (crm_lead.py:562-570): won needs probability 100 in a
 * won stage; lost is archived at probability 0; anything else is pending.
 */
export function computeWonStatus(input: WonStatusInput): WonStatus {
  const probability = input.probability ?? 0;
  if (probability === 100 && input.stageIsWon) return 'won';
  if (!input.active && probability === 0) return 'lost';
  return 'pending';
}
