import { Injectable } from '@nestjs/common';
import { parseDistributionAccountIds, normalizeDistribution } from '@odoo/addon-analytic';
import { PrismaService } from '@odoo/pkg-db';

import { assertId, assertOptionalId, pageBounds } from '../common/read-input';

import type { AnalyticAccountRef, AnalyticDistribution } from '@odoo/addon-analytic';
import type {
  AnalyticDistributionListInput,
  AnalyticDistributionPage,
  AnalyticDistributionReadInput,
  AnalyticDistributionReadResult,
} from './analytic-read.types';

const DISTRIBUTION_MODEL_SELECT = {
  id: true,
  analyticDistribution: true,
  companyId: true,
  partnerCategoryId: true,
  partnerId: true,
  sequence: true,
} as const;

interface DistributionModelRow {
  readonly id: bigint;
  readonly analyticDistribution: unknown;
  readonly companyId: bigint | null;
  readonly partnerCategoryId: bigint | null;
  readonly partnerId: bigint | null;
  readonly sequence: number | null;
}

interface NormalizeOptions {
  readonly companyId?: bigint;
  readonly requiredRootPlanIds?: readonly bigint[];
}

/** Company record rule, simplified to exact company or shared (company_id NULL). */
function companyScope(companyId: bigint | undefined): {
  OR?: Array<{ companyId: bigint } | { companyId: null }>;
} {
  return companyId === undefined ? {} : { OR: [{ companyId }, { companyId: null }] };
}

/**
 * Read-only analytic master data (account.analytic.distribution.model)
 * through Prisma, with the stored analytic_distribution normalized by the
 * pure addon-analytic port against the visible analytic account catalog.
 * Malformed keys or unknown accounts surface as AnalyticDistributionError;
 * nothing is cleaned or written. No route and no authorization of its own.
 */
@Injectable()
export class AnalyticReadService {
  constructor(private readonly prisma: PrismaService) {}

  async getDistributionModel(
    input: AnalyticDistributionReadInput,
  ): Promise<AnalyticDistributionReadResult | null> {
    const id = assertId(input.id, 'id');
    const companyId = assertOptionalId(input.companyId, 'companyId');
    const row = await this.prisma.client.accountAnalyticDistributionModel.findFirst({
      where: { id, ...companyScope(companyId) },
      select: DISTRIBUTION_MODEL_SELECT,
    });
    if (row === null) return null;
    const catalog = await this.loadCatalog(this.accountIdsOf([row]), companyId);
    return this.toResult(row, catalog, input);
  }

  async listDistributionModels(
    input: AnalyticDistributionListInput = {},
  ): Promise<AnalyticDistributionPage> {
    const companyId = assertOptionalId(input.companyId, 'companyId');
    const { limit, offset } = pageBounds(input.limit, input.offset);
    const where = companyScope(companyId);
    const [rows, total] = await Promise.all([
      this.prisma.client.accountAnalyticDistributionModel.findMany({
        where,
        select: DISTRIBUTION_MODEL_SELECT,
        orderBy: { id: 'asc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.accountAnalyticDistributionModel.count({ where }),
    ]);
    const catalog = await this.loadCatalog(this.accountIdsOf(rows), companyId);
    return {
      items: rows.map((row) => this.toResult(row, catalog, input)),
      total,
      limit,
      offset,
    };
  }

  private accountIdsOf(rows: readonly DistributionModelRow[]): ReadonlySet<bigint> {
    const ids = new Set<bigint>();
    for (const row of rows) {
      for (const id of parseDistributionAccountIds(
        row.analyticDistribution as AnalyticDistribution,
      )) {
        ids.add(id);
      }
    }
    return ids;
  }

  private async loadCatalog(
    ids: ReadonlySet<bigint>,
    companyId: bigint | undefined,
  ): Promise<ReadonlyMap<bigint, AnalyticAccountRef>> {
    if (ids.size === 0) return new Map();
    const rows = await this.prisma.client.accountAnalyticAccount.findMany({
      where: { id: { in: [...ids] }, ...companyScope(companyId) },
      select: { id: true, planId: true, rootPlanId: true },
      orderBy: { id: 'asc' },
    });
    const catalog = new Map<bigint, AnalyticAccountRef>();
    for (const row of rows) {
      catalog.set(row.id, {
        id: row.id,
        planId: row.planId,
        ...(row.rootPlanId === null ? {} : { rootPlanId: row.rootPlanId }),
      });
    }
    return catalog;
  }

  private toResult(
    row: DistributionModelRow,
    catalog: ReadonlyMap<bigint, AnalyticAccountRef>,
    options: NormalizeOptions,
  ): AnalyticDistributionReadResult {
    const raw = row.analyticDistribution as AnalyticDistribution;
    const distribution = normalizeDistribution(raw, [...catalog.values()], {
      requiredRootPlanIds: options.requiredRootPlanIds ?? [],
    });
    return {
      id: row.id,
      companyId: row.companyId,
      partnerId: row.partnerId,
      partnerCategoryId: row.partnerCategoryId,
      sequence: row.sequence,
      distribution,
      accountIds: [...parseDistributionAccountIds(raw)].sort((left, right) =>
        left < right ? -1 : left > right ? 1 : 0,
      ),
      accounts: [...catalog.values()],
    };
  }
}
