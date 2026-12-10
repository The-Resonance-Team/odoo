import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { getPrisma, PrismaModule, PrismaService } from '@odoo/pkg-db';
import { Client } from 'pg';

import { CrmLeadReadModule } from '../../src/crm-lead-read/crm-lead-read.module';
import { CrmLeadReadService } from '../../src/crm-lead-read/crm-lead-read.service';
import {
  adminUrlFromEnv,
  createDisposablePostgres,
  insertId,
} from '../support/disposable-postgres';

/**
 * Disposable-Postgres harness for the CRM lead read integration test.
 * Creates one uniquely named database on a loopback PostgreSQL 19 server
 * named by CRM_LEAD_READ_TEST_ADMIN_URL through the shared
 * ../support/disposable-postgres helper, seeds a stage, a team, a lead with
 * both and a lead without a team, and drops the database on cleanup. Fails
 * closed when the variable is absent or not loopback.
 */
export interface CrmLeadReadHarness {
  readonly stageId: bigint;
  readonly teamId: bigint;
  readonly leadWithStageAndTeamId: bigint;
  readonly leadWithoutTeamId: bigint;
  readonly service: CrmLeadReadService;
  readonly pg: Client;
  cleanup: () => Promise<void>;
}

export async function createCrmLeadReadHarness(): Promise<CrmLeadReadHarness> {
  const adminUrl = adminUrlFromEnv('CRM_LEAD_READ_TEST_ADMIN_URL');
  const postgres = await createDisposablePostgres('crmleadread', adminUrl);
  const db = postgres.client;
  const id = (sql: string, params: unknown[] = []): Promise<bigint> => insertId(db, sql, params);
  let prismaClient: ReturnType<typeof getPrisma> | undefined;
  try {
    const stageId = await id(
      `INSERT INTO "CrmStage" (name, sequence, fold, is_won)
       VALUES ('{"en_US":"Qualified","vi_VN":"Đủ điều kiện"}'::jsonb, 2, false, false) RETURNING id`,
    );
    const teamId = await id(
      `INSERT INTO "SalesTeam" (name, sequence, active)
       VALUES ('{"en_US":"Direct Sales","vi_VN":"Bán hàng trực tiếp"}'::jsonb, 1, true) RETURNING id`,
    );

    const leadWithStageAndTeamId = await id(
      `INSERT INTO "CrmLead"
         (name, type, active, probability, automated_probability, won_status,
          expected_revenue, prorated_revenue, stage_id, team_id)
       VALUES ('Big deal', 'opportunity', true, 40, 40, 'pending', 250.50, 100.20, $1, $2)
       RETURNING id`,
      [stageId, teamId],
    );
    const leadWithoutTeamId = await id(
      `INSERT INTO "CrmLead"
         (name, type, active, probability, automated_probability, won_status,
          expected_revenue, prorated_revenue, stage_id)
       VALUES ('Inbound lead', 'lead', true, 30, 60, 'pending', NULL, NULL, $1)
       RETURNING id`,
      [stageId],
    );

    process.env.DATABASE_URL = postgres.testUrl.toString();
    prismaClient = getPrisma();
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, CrmLeadReadModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ client: prismaClient })
      .compile();
    const service = moduleRef.get(CrmLeadReadService);

    return {
      stageId,
      teamId,
      leadWithStageAndTeamId,
      leadWithoutTeamId,
      service,
      pg: db,
      cleanup: async () => {
        await prismaClient?.$disconnect().catch(() => undefined);
        await postgres.cleanup();
      },
    };
  } catch (error) {
    await prismaClient?.$disconnect().catch(() => undefined);
    await postgres.cleanup();
    throw error;
  }
}
