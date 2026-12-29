import { describe, expect, test } from 'bun:test';
import type { PrismaService } from '@odoo/pkg-db';
import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const sessionUser = 7n;
function writePrisma(overrides: Record<string, unknown> = {}): PrismaService {
  const client: Record<string, unknown> = {
    userRole: { findMany: async () => [] },
    roleInheritance: { findMany: async () => [] },
    externalIdentifier: { findMany: async () => [] },
    ...overrides,
  };
  client.$transaction = async (work: (tx: unknown) => Promise<unknown>) => work(client);
  return prismaWith(client);
}
const computeRow = (overrides: Record<string, unknown> = {}) => ({
  id: 5n,
  name: 'Alice',
  parentId: null,
  parent: null,
  ...overrides,
});
const partnerRow = (overrides: Record<string, unknown> = {}) => ({
  id: 5n,
  name: 'Alice',
  completeName: 'Alice',
  type: 'contact',
  isCompany: false,
  active: true,
  parentId: null,
  parent: null,
  commercialPartner: null,
  company: null,
  email: null,
  phone: null,
  street: null,
  street2: null,
  postalCode: null,
  city: null,
  country: null,
  region: null,
  taxIdentifier: null,
  website: null,
  jobTitle: null,
  language: null,
  timezone: null,
  color: null,
  ...overrides,
});

describe('toggle_active', () => {
  test('toggles active flag', async () => {
    const updates: Record<string, unknown>[] = [];
    const prisma = writePrisma({
      partner: {
        updateMany: async (args: { data: Record<string, unknown> }) => {
          updates.push(args.data);
          return { count: 1 };
        },
        findMany: async (args: { select?: Record<string, unknown> }) =>
          args.select?.commercialPartner !== undefined
            ? [partnerRow({ active: true })]
            : [computeRow()],
        update: async () => ({}),
      },
    });
    expect(
      await callModel(
        prisma,
        { model: 'res.partner', method: 'toggle_active', args: [[5]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(updates).toContainEqual({ active: false });
  });
});
