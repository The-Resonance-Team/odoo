// Pure ports of the crm.lead won/lost decisions of conversion.
// Source: odoo-old/addons/crm/models/crm_lead.py
//   action_unarchive :1031-1040
//   action_set_lost  :1051-1055
//   action_set_won   :1057-1081
// and odoo-old/addons/crm/models/crm_stage.py write :70-85.
// The stage searches, the archive write, mail/chatter and DML stay in the
// caller: these functions only decide values.

import { computeWonProbabilityValues, WON_PROBABILITY, type WonProbabilityValues } from './won';

export interface WonStageCandidate {
  readonly id: bigint;
  readonly sequence: number;
}

export interface WonStageWriteInput {
  /** `lead.stage_id.sequence`. */
  readonly currentStageSequence: number;
  /** Won stages in `_stage_find` order (`sequence, id`). */
  readonly wonStages: readonly WonStageCandidate[];
}

export interface WonStageWrite {
  /** Empty when there is no won stage (Odoo writes stage_id False). */
  readonly stageId: bigint | null;
  readonly probability: typeof WON_PROBABILITY;
}

/**
 * `action_set_won` stage choice and write values (crm_lead.py:1057-1081): the
 * first won stage above the current sequence, else the last won stage at or
 * below it, then stage_id and probability 100 are written. The grouping of
 * leads by chosen stage is a batching detail left to the caller.
 * Odoo cases: test_crm_lead.py:560-580 (`test_crm_lead_stages`: the generic won
 * stage, sequence 30, wins over the team won stage, sequence 70) and
 * test_crm_lead_convert.py:142-150.
 */
export function computeWonStageWrite(input: WonStageWriteInput): WonStageWrite {
  const nextStage = input.wonStages.find((stage) => stage.sequence > input.currentStageSequence);
  if (nextStage) {
    return { stageId: nextStage.id, probability: WON_PROBABILITY };
  }
  const previousStage = [...input.wonStages]
    .reverse()
    .find((stage) => stage.sequence <= input.currentStageSequence);
  return { stageId: previousStage ? previousStage.id : null, probability: WON_PROBABILITY };
}

export interface LostWriteValues {
  readonly lostReasonId: bigint | null;
  readonly probability: 0;
  readonly automatedProbability: 0;
}

/**
 * `action_set_lost` write values (crm_lead.py:1051-1055) as applied by the
 * lost wizard (odoo-old/addons/crm/wizard/crm_lead_lost.py:19-30):
 * `{**additional_values, 'probability': 0, 'automated_probability': 0}`, the
 * two probabilities winning over additional values. Only `lost_reason_id` is
 * modelled; other additional values are merged by the caller. The archive
 * (`active` False, models.py:5282-5292) is a separate write.
 * Odoo cases: test_crm_lead_convert.py:526-529 (a lost lead is not converted)
 * and test_crm_lead.py:310-316 (a lost lead gets a closing date).
 */
export function computeLostWriteValues(lostReasonId: bigint | null): LostWriteValues {
  return { lostReasonId, probability: 0, automatedProbability: 0 };
}

export interface UnarchiveValuesInput {
  /** `active` before the unarchive. */
  readonly active: boolean;
}

export interface UnarchiveValues {
  /** The lead was archived and is being restored. */
  readonly restored: boolean;
  /** `lost_reason_id` to clear, only when restored. */
  readonly lostReasonId?: null;
  /** The restored lead recomputes its probabilities, only when restored. */
  readonly recomputeProbability?: boolean;
}

/**
 * `action_unarchive` (crm_lead.py:1031-1040): only a lead that was inactive is
 * "activated"; it clears its lost reason and recomputes probabilities. A lead
 * that was already active changes nothing.
 * Odoo case: test_crm_lead_convert.py:136-140 (archive then unarchive).
 */
export function computeUnarchiveValues(input: UnarchiveValuesInput): UnarchiveValues {
  if (input.active) {
    return { restored: false };
  }
  return { restored: true, lostReasonId: null, recomputeProbability: true };
}

export interface StageWonUpdatesInput {
  /** `vals.get('is_won')`: undefined when the stage write does not touch it. */
  readonly isWon: boolean | undefined;
  /** Number of leads currently in the written stages. */
  readonly leadCount: number;
}

export type StageWonUpdates =
  | { readonly action: 'none' }
  | ({ readonly action: 'forceWon' } & WonProbabilityValues)
  | { readonly action: 'recompute' };

/**
 * `crm.stage.write` won branch (crm_stage.py:70-85): writing `is_won` on
 * stages that still have leads forces probability 100 on them when the stage
 * becomes won, and recomputes the automated probability when it stops being
 * won. The lead search and the writes stay in the caller.
 * Odoo source: crm_stage.py:79-84; no Odoo test covers this branch directly.
 */
export function computeStageWonUpdates(input: StageWonUpdatesInput): StageWonUpdates {
  if (input.isWon === undefined || input.leadCount === 0) {
    return { action: 'none' };
  }
  if (input.isWon) {
    return { action: 'forceWon', ...computeWonProbabilityValues() };
  }
  return { action: 'recompute' };
}
