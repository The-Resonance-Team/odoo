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
const partnerRow = () => ({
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
});
const computeRow = () => ({ id: 5n, name: 'Alice', parentId: null, parent: null });

describe('web_save next_id', () => {
  test('accepts next_id arg for Odoo compatibility', async () => {
    const prisma = writePrisma({
      partner: {
        create: async () => ({ id: 5n }),
        findMany: async (args: { select?: Record<string, unknown> }) =>
          args.select?.commercialPartner !== undefined ? [partnerRow()] : [computeRow()],
        update: async () => ({}),
      },
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'web_save',
          args: [[], { name: 'Alice' }, { name: {} }, 99],
          kwargs: {},
        },
        sessionUser,
      ),
    ).toEqual([{ id: 5, name: 'Alice' }]);
  });
});
