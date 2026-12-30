import { BadRequestException } from '@nestjs/common';
import {
  computeCreateDateClosed,
  computeDateClosedUpdate,
  computeDateLastStageUpdate,
  computeDateOpen,
  computeStageChange,
  computeStageId,
  computeWonStatus,
} from '@odoo/addon-crm';

import { delegateOf, findStageForTeam, idOf, loadStages } from './web.writes.crm-lead.stages';

import type { WriteClient } from './web.writes';

interface LeadRow {
  readonly id: bigint;
  readonly active: boolean | null;
  readonly probability: number | null;
  readonly automatedProbability: number | null;
  readonly stageId: bigint | null;
  readonly teamId: bigint | null;
  readonly userId: bigint | null;
  readonly dateOpen: Date | null;
  readonly dateLastStageUpdate: Date | null;
  readonly dateClosed: Date | null;
  readonly wonStatus: string | null;
}

interface LeadDelegate {
  findMany(args: {
    readonly where: Record<string, unknown>;
    readonly select?: Record<string, unknown>;
  }): Promise<LeadRow[]>;
  update(args: {
    readonly where: { readonly id: bigint };
    readonly data: Record<string, unknown>;
  }): Promise<unknown>;
}

const leadSelect = {
  id: true,
  active: true,
  probability: true,
  automatedProbability: true,
  stageId: true,
  teamId: true,
  userId: true,
  dateOpen: true,
  dateLastStageUpdate: true,
  dateClosed: true,
  wonStatus: true,
};

function sameDate(left: Date | null, right: Date | null): boolean {
  return (left?.getTime() ?? null) === (right?.getTime() ?? null);
}

const WON_STAGE_ERROR = 'A lead in a Won stage cannot be lost. Move it to another stage first.';

/**
 * Odoo's crm.lead write state decisions that are directly derivable from the
 * stored rows and the explicit values (crm_lead.py:760-811):
 * stage-change timestamp and won-stage forced values, assignment date on
 * user change, and date_closed from probability/active/stage.
 */
export async function crmLeadBeforeWrite(
  tx: WriteClient,
  ids: readonly bigint[],
  values: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const now = new Date();
  const [rows, stages] = await Promise.all([
    delegateOf<LeadDelegate>(tx, 'crmLead').findMany({
      where: { id: { in: [...ids] } },
      select: leadSelect,
    }),
    loadStages(tx),
  ]);
  const derived: Record<string, unknown> = {};

  const newStageId = idOf(values.stage_id);
  if (newStageId !== undefined) {
    const newStageIsWon = stages.byId.get(newStageId ?? -1n)?.isWon === true;
    const stageChange = computeStageChange({
      currentStageIds: rows.map((row) => row.stageId),
      newStageId,
      newStageIsWon,
      now,
    });
    if (stageChange.stageUpdated) derived.dateLastStageUpdate = now;
    if (stageChange.wonValues !== undefined) {
      derived.active = stageChange.wonValues.active;
      derived.probability = stageChange.wonValues.probability;
      derived.automatedProbability = stageChange.wonValues.automatedProbability;
    }
    // Odoo's won-stage split (crm_lead.py:797-811): moving between won stages
    // does not change date_closed.
    const allAlreadyWon =
      rows.length > 0 &&
      rows.every((row) => row.stageId !== null && stages.byId.get(row.stageId)?.isWon === true);
    if (!(stageChange.stageIsWon && allAlreadyWon)) {
      const dateClosed = computeDateClosedUpdate({
        values: {
          probability:
            stageChange.wonValues?.probability ??
            (typeof values.probability === 'number' ? values.probability : undefined),
          active:
            stageChange.wonValues?.active ??
            (typeof values.active === 'boolean' ? values.active : undefined),
        },
        stageUpdated: stageChange.stageUpdated,
        stageIsWon: stageChange.stageIsWon,
        now,
      });
      if (dateClosed !== undefined) derived.dateClosed = dateClosed;
    }
  } else if ('probability' in values || 'active' in values) {
    const dateClosed = computeDateClosedUpdate({
      values: {
        probability: typeof values.probability === 'number' ? values.probability : undefined,
        active: typeof values.active === 'boolean' ? values.active : undefined,
      },
      stageUpdated: false,
      stageIsWon: false,
      now,
    });
    if (dateClosed !== undefined) derived.dateClosed = dateClosed;
  }

  if ('user_id' in values) {
    const newUserId = idOf(values.user_id);
    if (newUserId === null) {
      derived.dateOpen = null;
    } else if (newUserId !== undefined && rows.some((row) => row.userId !== newUserId)) {
      derived.dateOpen = now;
    }
  }
  return derived;
}

/**
 * Odoo's create computes that are directly derivable from stored data
 * (crm_lead.py:339-349, 351-355, 729-737, 257-262): stage team visibility,
 * won-stage probability, assignment/last-stage/closed dates and won_status.
 */
export async function crmLeadAfterCreate(
  tx: WriteClient,
  id: bigint,
  values: Record<string, unknown>,
): Promise<void> {
  const now = new Date();
  const lead = delegateOf<LeadDelegate>(tx, 'crmLead');
  const [row] = await lead.findMany({ where: { id }, select: leadSelect });
  if (row === undefined) return;
  const stages = await loadStages(tx);

  const update: Record<string, unknown> = {};
  const found = findStageForTeam(stages, row.teamId);
  const stageId = computeStageId({
    stageId: row.stageId,
    stageTeamIds: stages.teamIdsByStage.get(row.stageId ?? -1n) ?? [],
    teamId: row.teamId,
    foundStageId: found,
  });
  if (stageId !== row.stageId) update.stageId = stageId;
  const stageIsWon = stageId !== null && stages.byId.get(stageId)?.isWon === true;

  let probability = row.probability ?? 0;
  if (stageIsWon) {
    if (values.probability !== undefined && values.probability !== 100) {
      throw new BadRequestException(WON_STAGE_ERROR);
    }
    if (probability !== 100) {
      probability = 100;
      update.probability = 100;
      update.automatedProbability = 100;
    }
  }

  const dateOpen = computeDateOpen({ dateOpen: row.dateOpen, userId: row.userId, now });
  if (!sameDate(dateOpen, row.dateOpen)) update.dateOpen = dateOpen;
  const dateLastStageUpdate = computeDateLastStageUpdate({
    dateLastStageUpdate: row.dateLastStageUpdate,
    now,
  });
  if (!sameDate(dateLastStageUpdate, row.dateLastStageUpdate)) {
    update.dateLastStageUpdate = dateLastStageUpdate;
  }
  const dateClosed = computeCreateDateClosed({ dateClosed: row.dateClosed, stageIsWon, now });
  if (!sameDate(dateClosed, row.dateClosed)) update.dateClosed = dateClosed;

  const wonStatus = computeWonStatus({ active: row.active !== false, probability, stageIsWon });
  if (row.wonStatus !== wonStatus) update.wonStatus = wonStatus;
  if (Object.keys(update).length > 0) await lead.update({ where: { id }, data: update });
}

/**
 * Maintains won_status (_compute_won_status, crm_lead.py:562-570) and enforces
 * the won-stage validity constraint (_check_won_validity, crm_lead.py:257-262)
 * from the stored lead and stage rows inside the write transaction.
 */
export async function crmLeadAfterWrite(tx: WriteClient, ids: readonly bigint[]): Promise<void> {
  if (ids.length === 0) return;
  const lead = delegateOf<LeadDelegate>(tx, 'crmLead');
  const [rows, stages] = await Promise.all([
    lead.findMany({ where: { id: { in: [...ids] } }, select: leadSelect }),
    loadStages(tx),
  ]);
  await Promise.all(
    rows.map((row) => {
      const stageIsWon = row.stageId !== null && stages.byId.get(row.stageId)?.isWon === true;
      const probability = row.probability ?? 0;
      if (stageIsWon && probability !== 100) throw new BadRequestException(WON_STAGE_ERROR);
      const wonStatus = computeWonStatus({ active: row.active !== false, probability, stageIsWon });
      return row.wonStatus === wonStatus
        ? Promise.resolve()
        : lead.update({ where: { id: row.id }, data: { wonStatus } });
    }),
  );
}
