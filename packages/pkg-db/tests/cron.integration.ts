import { afterAll, beforeAll, expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back test data');

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

async function cron(
  tx: import('@prisma/client').Prisma.TransactionClient,
  name: string | null = 'Scheduled action',
) {
  const partner = await tx.partner.create({ data: { name: 'User partner' } });
  const currency = await tx.currency.create({
    data: { code: crypto.randomUUID(), symbol: '$' },
  });
  const companyPartner = await tx.partner.create({
    data: { name: 'Company partner' },
  });
  const company = await tx.company.create({
    data: {
      name: crypto.randomUUID(),
      partnerId: companyPartner.id,
      currencyId: currency.id,
    },
  });
  const user = await tx.user.create({
    data: {
      login: crypto.randomUUID(),
      partnerId: partner.id,
      defaultCompanyId: company.id,
    },
  });
  const metadata = await tx.modelMetadata.create({
    data: {
      name: { en_US: 'Model' },
      technicalName: 'test.model',
      order: 'id',
    },
  });
  const action = await tx.action.create({
    data: {
      name: { en_US: 'Scheduled action' },
      type: 'ir.actions.server',
      bindingType: 'action',
      server: {
        create: {
          modelId: metadata.id,
          usage: 'ir_cron',
          state: 'code',
          code: 'pass',
        },
      },
    },
    include: { server: true },
  });
  if (!action.server) throw new Error('Missing server action');
  const job = await tx.cronJob.create({
    data: {
      serverActionId: action.server.actionId,
      name,
      userId: user.id,
      active: true,
      intervalNumber: 1,
      intervalType: 'days',
      nextCall: new Date('2026-12-01T00:00:00Z'),
    },
  });
  return { job, action };
}

test('cron jobs delegate to one canonical server action and scheduler user', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { job, action } = await cron(tx);
      expect(job.id).toBeGreaterThan(0n);
      expect(job.serverActionId).toBe(action.server?.actionId ?? 0n);
      expect(
        await tx.cronJob.findUniqueOrThrow({
          where: { id: job.id },
          include: { serverAction: { include: { action: true } }, user: true },
        }),
      ).toMatchObject({ serverAction: { action: { id: action.id } } });
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('cron stored names may be null', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { job } = await cron(tx, null);
      expect(await tx.cronJob.findUniqueOrThrow({ where: { id: job.id } })).toMatchObject({
        name: null,
      });
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('cron interval number must be strictly positive', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { job } = await cron(tx);
      await tx.cronJob.update({
        where: { id: job.id },
        data: { intervalNumber: 0 },
      });
    }),
  ).rejects.toMatchObject({
    code: 'P2039',
    meta: {
      modelName: 'CronJob',
      driverAdapterError: { cause: { originalCode: '23514' } },
    },
  });
});

test('cron triggers and progress cascade when the job is deleted', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { job } = await cron(tx);
      await tx.cronTrigger.create({
        data: { cronId: job.id, callAt: job.nextCall },
      });
      await tx.cronProgress.create({
        data: { cronId: job.id, remaining: 2, done: 1 },
      });
      await tx.cronJob.delete({ where: { id: job.id } });
      expect(await tx.cronTrigger.count({ where: { cronId: job.id } })).toBe(0);
      expect(await tx.cronProgress.count({ where: { cronId: job.id } })).toBe(0);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('one server action can back multiple cron jobs', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { job } = await cron(tx);
      const second = await tx.cronJob.create({
        data: {
          serverActionId: job.serverActionId,
          name: 'Second schedule',
          userId: job.userId,
          intervalNumber: 2,
          intervalType: 'hours',
          nextCall: job.nextCall,
        },
      });
      const serverAction = await tx.actionServer.findUniqueOrThrow({
        where: { actionId: job.serverActionId },
        include: { cronJobs: true },
      });
      const jobIds = serverAction.cronJobs.map(({ id }) => id);
      expect(new Set(jobIds)).toEqual(new Set([job.id, second.id]));
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a server action cannot be deleted while a cron job references it', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const { job } = await cron(tx);
      await tx.actionServer.delete({ where: { actionId: job.serverActionId } });
    }),
  ).rejects.toMatchObject({ code: 'P2003' });
});
