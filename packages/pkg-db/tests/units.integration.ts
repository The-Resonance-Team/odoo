import { afterAll, beforeAll, expect, test } from 'bun:test';
import { connectTestClient, disconnectTestClient } from './test-client';
import type { TestPrisma } from './test-client';

let prisma: TestPrisma;
const rollback = new Error('roll back test data');

beforeAll(async () => {
  prisma = connectTestClient();
});

afterAll(async () => {
  await disconnectTestClient(prisma);
});

test('units retain translated names, exact factors, and reference hierarchy', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const root = await tx.unitOfMeasure.create({
        data: { name: { en_US: 'Each' }, relativeFactor: '1', factor: '1' },
      });
      const child = await tx.unitOfMeasure.create({
        data: {
          name: { en_US: 'Pack' },
          relativeFactor: '12.5',
          relativeUnitId: root.id,
          parentPath: `${root.id}/`,
        },
      });
      expect(root.id).toBeGreaterThan(0n);
      expect(child.id).toBeGreaterThan(0n);
      expect(child.relativeFactor.toString()).toBe('12.5');
      expect(child.factor).toBeNull();
      expect(
        (
          await tx.unitOfMeasure.findUniqueOrThrow({
            where: { id: root.id },
            include: { relatedUnits: true },
          })
        ).relatedUnits.map((unit) => unit.id),
      ).toEqual([child.id]);
      await tx.unitOfMeasure.delete({ where: { id: root.id } });
      expect(await tx.unitOfMeasure.findUnique({ where: { id: child.id } })).toBeNull();
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('the source non-zero factor check rejects zero', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await tx.unitOfMeasure.create({
        data: { name: { en_US: 'Zero' }, relativeFactor: '0' },
      });
    }),
  ).rejects.toMatchObject({
    code: 'P2039',
    meta: {
      modelName: 'UnitOfMeasure',
      driverAdapterError: { cause: { originalCode: '23514' } },
    },
  });
});

test('the database factor check is non-zero, not positive-only', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const root = await tx.unitOfMeasure.create({
        data: { name: { en_US: 'Each' }, relativeFactor: '1' },
      });
      const unit = await tx.unitOfMeasure.create({
        data: {
          name: { en_US: 'Negative' },
          relativeFactor: '-2',
          relativeUnitId: root.id,
        },
      });
      expect(unit.relativeFactor.toString()).toBe('-2');
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a unit reference must identify an existing unit', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await tx.unitOfMeasure.create({
        data: {
          name: { en_US: 'Missing' },
          relativeFactor: '1',
          relativeUnitId: 999_999_999n,
        },
      });
    }),
  ).rejects.toMatchObject({ code: 'P2003' });
});
