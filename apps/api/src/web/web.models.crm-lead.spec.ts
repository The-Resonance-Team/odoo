import { describe, expect, test } from 'bun:test';
import { BadRequestException } from '@nestjs/common';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const leadRow = (overrides: Record<string, unknown> = {}) => ({
  id: 1n,
  name: 'Big Deal',
  active: true,
  type: 'opportunity',
  priority: '2',
  stage: { id: 3n, name: { en_US: 'Qualified' } },
  user: { id: 2n, login: 'alice', partner: { name: 'Alice' } },
  team: { id: 4n, name: { en_US: 'Sales' } },
  partner: { id: 5n, name: 'Acme' },
  company: { id: 6n, name: 'My Company' },
  contactName: 'Bob',
  partnerName: 'Acme Corp',
  emailFrom: 'bob@acme.test',
  phone: '+123456789',
  expectedRevenue: 1500.5,
  probability: 30,
  dateDeadline: new Date('2026-04-01T00:00:00Z'),
  dateOpen: new Date('2026-03-10T09:00:00Z'),
  dateClosed: null,
  createdAt: new Date('2026-03-01T08:00:00Z'),
  updatedAt: new Date('2026-03-11T08:00:00Z'),
  description: '<p>Important</p>',
  lostReason: null,
  color: 1,
  crmLeadTags: [{ tagId: 10n }, { tagId: 11n }],
  wonStatus: 'pending',
  ...overrides,
});

describe('crm.lead adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({ crmLead: { findMany: async () => [leadRow()] } });
    expect(
      await callModel(prisma, {
        model: 'crm.lead',
        method: 'read',
        args: [
          [1],
          [
            'name',
            'display_name',
            'type',
            'stage_id',
            'user_id',
            'team_id',
            'partner_id',
            'expected_revenue',
            'probability',
            'date_deadline',
            'tag_ids',
            'won_status',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 1,
        name: 'Big Deal',
        display_name: 'Big Deal',
        type: 'opportunity',
        stage_id: [3, 'Qualified'],
        user_id: [2, 'Alice'],
        team_id: [4, 'Sales'],
        partner_id: [5, 'Acme'],
        expected_revenue: 1500.5,
        probability: 30,
        date_deadline: '2026-04-01',
        tag_ids: [10, 11],
        won_status: 'pending',
      },
    ]);
  });

  test('search_read filters the domain and projects fields', async () => {
    const prisma = prismaWith({
      crmLead: {
        findMany: async () => [
          leadRow({ id: 1n, name: 'Alpha', type: 'lead' }),
          leadRow({ id: 2n, name: 'Beta', type: 'opportunity', partner: null }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'crm.lead',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['name', '=', 'Beta']], fields: ['name', 'type', 'partner_id'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 2, name: 'Beta', type: 'opportunity', partner_id: false }]);
  });

  test('write is not served for read-only crm.lead', async () => {
    await expect(
      callModel(prismaWith({}), {
        model: 'crm.lead',
        method: 'write',
        args: [[1], { name: 'X' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
