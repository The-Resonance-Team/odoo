// Pure ports of the maintenance.stage ordering and of the stage selection
// compute of maintenance.request.
// Source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee).

import { unionIds } from './maintenance-common';

export interface StageRecord {
  readonly id: bigint;
  readonly sequence: number;
}

/** `_order = 'sequence, id'` (maintenance.py:15): sequence first, then id. */
export function compareStageOrder(left: StageRecord, right: StageRecord): number {
  if (left.sequence !== right.sequence) return left.sequence - right.sequence;
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
}

/** A `maintenance_team_ids` group of the stage read group (`:391-405`). */
export interface StageGroup {
  /** The team of the group; null is the group of stages without a team. */
  readonly teamId: bigint | null;
  readonly stages: readonly StageRecord[];
}

export interface RequestStageValues {
  readonly teamId: bigint | null;
  readonly stageId: bigint | null;
}

export interface RequestStageUpdate {
  /** The stage after the compute; null is Odoo's empty recordset. */
  readonly stageId: bigint | null;
}

/** `recordset | recordset`: first-occurrence order, duplicates removed. */
function unionStages(left: readonly StageRecord[], right: readonly StageRecord[]): StageRecord[] {
  const byId = new Map([...left, ...right].map((stage) => [stage.id, stage]));
  return unionIds(
    left.map((stage) => stage.id),
    right.map((stage) => stage.id),
  ).map((id) => byId.get(id) as StageRecord);
}

/** `recordset.sorted('sequence')`: a stable sort on sequence only. */
function sortBySequence(stages: readonly StageRecord[]): StageRecord[] {
  return [...stages].sort((left, right) => left.sequence - right.sequence);
}

/**
 * `_compute_stage_id` (maintenance.py:390-423): the stages of a team are its
 * own stages plus the unassigned ones, sorted by sequence; a team without a
 * group gets the unassigned stages, a request without a team gets every
 * stage. The current stage is kept when it is still valid, otherwise the
 * first valid stage (or the empty recordset) is assigned.
 *
 * The read-group rows are an input: `groups` carries the source's iteration
 * order, which decides the union order before the stable sequence sort.
 */
export function computeStageId(
  groups: readonly StageGroup[],
  requests: readonly RequestStageValues[],
): RequestStageUpdate[] {
  const teamToStage = new Map<bigint, StageRecord[]>();
  let allStages: StageRecord[] = [];
  let unassignedStages: StageRecord[] = [];
  for (const group of groups) {
    if (group.teamId !== null) {
      teamToStage.set(group.teamId, [...group.stages]);
    } else {
      unassignedStages = [...group.stages];
    }
    allStages = unionStages(allStages, group.stages);
  }
  for (const [teamId, stages] of teamToStage) {
    teamToStage.set(teamId, sortBySequence(unionStages(stages, unassignedStages)));
  }
  unassignedStages = sortBySequence(unassignedStages);
  allStages = sortBySequence(allStages);

  return requests.map((request) => {
    let validStages: readonly StageRecord[];
    if (request.teamId !== null && teamToStage.has(request.teamId)) {
      validStages = teamToStage.get(request.teamId) ?? [];
    } else if (request.teamId !== null) {
      validStages = unassignedStages;
    } else {
      validStages = allStages;
    }
    const currentIsValid =
      request.stageId !== null && validStages.some((stage) => stage.id === request.stageId);
    return { stageId: currentIsValid ? request.stageId : (validStages[0]?.id ?? null) };
  });
}
