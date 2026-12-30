import { resolveTranslatedText } from '../common/translated-text';
import { getPipelineStages } from '@odoo/addon-crm';

import type { WriteClient } from './web.writes';

export interface StageRow {
  readonly id: bigint;
  readonly fold: boolean | null;
  readonly isWon: boolean | null;
  readonly sequence: number | null;
  readonly name: unknown;
}

interface StageTeamRow {
  readonly crmStageId: bigint;
  readonly crmTeamId: bigint;
}

interface StageDelegate {
  findMany(args: { readonly select: Record<string, unknown> }): Promise<StageRow[]>;
}

interface StageTeamDelegate {
  findMany(args: { readonly select: Record<string, unknown> }): Promise<StageTeamRow[]>;
}

export function delegateOf<T>(tx: WriteClient, name: string): T {
  const delegate = tx[name];
  if (delegate === undefined || delegate === null) {
    throw new Error(`Prisma delegate ${name} is missing`);
  }
  return delegate as T;
}

/** Reads the Odoo id from a validated many2one value. */
export function idOf(value: unknown): bigint | null | undefined {
  if (value === undefined) return undefined;
  if (value === false || value === null) return null;
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return BigInt(value);
  if (
    Array.isArray(value) &&
    typeof value[0] === 'number' &&
    Number.isSafeInteger(value[0]) &&
    value[0] > 0
  ) {
    return BigInt(value[0]);
  }
  return undefined;
}

export interface Stages {
  readonly byId: ReadonlyMap<bigint, StageRow>;
  readonly teamIdsByStage: ReadonlyMap<bigint, readonly bigint[]>;
}

export async function loadStages(tx: WriteClient): Promise<Stages> {
  const [stages, links] = await Promise.all([
    delegateOf<StageDelegate>(tx, 'crmStage').findMany({
      select: { id: true, fold: true, isWon: true, sequence: true, name: true },
    }),
    delegateOf<StageTeamDelegate>(tx, 'crmStageCrmTeam').findMany({
      select: { crmStageId: true, crmTeamId: true },
    }),
  ]);
  const teamIdsByStage = new Map<bigint, bigint[]>();
  for (const link of links) {
    const existing = teamIdsByStage.get(link.crmStageId) ?? [];
    existing.push(link.crmTeamId);
    teamIdsByStage.set(link.crmStageId, existing);
  }
  return { byId: new Map(stages.map((stage) => [stage.id, stage])), teamIdsByStage };
}

/**
 * Odoo's _stage_find(order='sequence, id', limit=1) with
 * domain=[('fold', '=', False)] and the team visibility domain
 * ['|', ('team_ids', '=', False), ('team_ids', 'in', team_ids)]
 * (crm_lead.py:339-343, 1001-1025; crm_stage.py:86-103).
 * Returns null when no stored stage is visible: no id is invented.
 */
export function findStageForTeam(stages: Stages, teamId: bigint | null): bigint | null {
  const pipeline = getPipelineStages(
    [...stages.byId.values()].map((stage) => ({
      id: stage.id,
      sequence: stage.sequence,
      name: resolveTranslatedText(stage.name) ?? '',
      fold: stage.fold,
    })),
  );
  return (
    pipeline.find((stage) => {
      const restricted = stages.teamIdsByStage.get(stage.id) ?? [];
      return restricted.length === 0 || (teamId !== null && restricted.includes(teamId));
    })?.id ?? null
  );
}
