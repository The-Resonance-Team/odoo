import { Injectable } from '@nestjs/common';
import {
  computeIsAutomatedProbability,
  computeProratedRevenue,
  computeWonStatus,
} from '@odoo/addon-crm';
import { PrismaService } from '@odoo/pkg-db';

import { assertId } from '../common/read-input';
import { resolveTranslatedText } from '../common/translated-text';

import type {
  CrmLeadReadInput,
  CrmLeadReadResult,
  CrmStageRead,
  CrmTeamRead,
} from './crm-lead-read.types';

const LEAD_SELECT = {
  id: true,
  name: true,
  type: true,
  active: true,
  probability: true,
  automatedProbability: true,
  wonStatus: true,
  expectedRevenue: true,
  proratedRevenue: true,
  stage: { select: { id: true, name: true, sequence: true, fold: true, isWon: true } },
  team: { select: { id: true, name: true, active: true } },
} as const;

interface StageRow {
  readonly id: bigint;
  readonly name: unknown;
  readonly sequence: number | null;
  readonly fold: boolean | null;
  readonly isWon: boolean | null;
}

interface TeamRow {
  readonly id: bigint;
  readonly name: unknown;
  readonly active: boolean | null;
}

/**
 * Read-only CRM lead aggregate (crm.lead with its crm.stage and crm.team)
 * through Prisma, normalized with the pure addon-crm ports: the automated
 * probability flag, the won status and the prorated expected revenue. No
 * write, no route and no authorization of its own: the caller must be trusted
 * internal code.
 *
 * Company record rules, access groups, the naive Bayes probability (it needs
 * the scoring frequency table) and the translated UI are not modelled; the
 * stored probability, automated probability and won status are read next to
 * their computed values.
 */
@Injectable()
export class CrmLeadReadService {
  constructor(private readonly prisma: PrismaService) {}

  async getLead(input: CrmLeadReadInput): Promise<CrmLeadReadResult | null> {
    const id = assertId(input.id, 'id');
    const language = input.language ?? 'en_US';
    const row = await this.prisma.client.crmLead.findUnique({
      where: { id },
      select: LEAD_SELECT,
    });
    if (row === null) return null;
    const stage = row.stage === null ? null : this.toStage(row.stage, language);
    const team = row.team === null ? null : this.toTeam(row.team, language);
    return {
      id: row.id,
      name: row.name,
      type: row.type,
      active: row.active ?? true,
      stage,
      team,
      probability: {
        probability: row.probability,
        automatedProbability: row.automatedProbability,
        isAutomated: computeIsAutomatedProbability({
          probability: row.probability,
          automatedProbability: row.automatedProbability,
        }),
        wonStatus: computeWonStatus({
          active: row.active ?? true,
          probability: row.probability,
          stageIsWon: stage?.isWon ?? false,
        }),
        storedWonStatus: row.wonStatus,
      },
      revenue: {
        expectedRevenue: row.expectedRevenue?.toString() ?? null,
        proratedRevenue: computeProratedRevenue({
          expectedRevenue:
            row.expectedRevenue === null ? null : Number(row.expectedRevenue.toString()),
          probability: row.probability,
        }),
        storedProratedRevenue: row.proratedRevenue?.toString() ?? null,
      },
    };
  }

  private toStage(row: StageRow, language: string): CrmStageRead {
    return {
      id: row.id,
      name: resolveTranslatedText(row.name, language),
      sequence: row.sequence,
      fold: row.fold ?? false,
      isWon: row.isWon ?? false,
    };
  }

  private toTeam(row: TeamRow, language: string): CrmTeamRead {
    return {
      id: row.id,
      name: resolveTranslatedText(row.name, language),
      active: row.active ?? true,
    };
  }
}
