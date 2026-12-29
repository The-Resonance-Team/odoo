import { describe, expect, test } from 'bun:test';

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
  city: 'Metropolis',
  state: { id: 8n, name: 'California' },
  country: { id: 9n, name: { en_US: 'United States' } },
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
  campaign: { id: 12n, name: 'Spring' },
  medium: { id: 13n, name: 'Email' },
  source: { id: 14n, name: 'Web' },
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
            'city',
            'state_id',
            'country_id',
            'expected_revenue',
            'probability',
            'date_deadline',
            'tag_ids',
            'campaign_id',
            'medium_id',
            'source_id',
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
        city: 'Metropolis',
        state_id: [8, 'California'],
        country_id: [9, 'United States'],
        expected_revenue: 1500.5,
        probability: 30,
        date_deadline: '2026-04-01',
        tag_ids: [10, 11],
        campaign_id: [12, 'Spring'],
        medium_id: [13, 'Email'],
        source_id: [14, 'Web'],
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

  test('fields_get describes the new address and UTM relations', async () => {
    const prisma = prismaWith({ crmLead: { findMany: async () => [] } });
    expect(
      await callModel(prisma, {
        model: 'crm.lead',
        method: 'fields_get',
        args: [
          ['city', 'state_id', 'country_id', 'campaign_id', 'medium_id', 'source_id', 'tag_ids'],
          ['type', 'string', 'relation'],
        ],
      }),
    ).toEqual({
      city: { type: 'char', string: 'City' },
      state_id: { type: 'many2one', string: 'State', relation: 'res.country.state' },
      country_id: { type: 'many2one', string: 'Country', relation: 'res.country' },
      campaign_id: { type: 'many2one', string: 'Campaign', relation: 'utm.campaign' },
      medium_id: { type: 'many2one', string: 'Medium', relation: 'utm.medium' },
      source_id: { type: 'many2one', string: 'Source', relation: 'utm.source' },
      tag_ids: { type: 'many2many', string: 'Tags', relation: 'crm.tag' },
    });
  });
});
