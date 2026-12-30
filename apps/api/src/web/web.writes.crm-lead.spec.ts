import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { leadRow, sessionUser, stageRow, writeCrmLeadPrisma } from './web.crm-lead.spec-support';

describe('crm.lead write surface: defaults, create, write and state computes', () => {
  test('default_get derives user_id and type from stored data without inventing a stage', async () => {
    const { prisma } = writeCrmLeadPrisma({
      userRole: [{ userId: sessionUser, roleId: 5n }],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'crm.lead',
          method: 'default_get',
          args: [
            [
              'name',
              'active',
              'type',
              'priority',
              'color',
              'expected_revenue',
              'user_id',
              'stage_id',
              'probability',
              'tag_ids',
            ],
          ],
        },
        sessionUser,
      ),
    ).toEqual({
      name: false,
      active: true,
      type: 'lead',
      priority: '0',
      color: 0,
      expected_revenue: 0,
      user_id: Number(sessionUser),
      stage_id: false,
      probability: 0,
      tag_ids: [],
    });
  });

  test('create maps the full writable field set and derives stored-data defaults', async () => {
    const { prisma, state } = writeCrmLeadPrisma();
    expect(
      await callModel(
        prisma,
        {
          model: 'crm.lead',
          method: 'create',
          args: [
            {
              name: 'New Deal',
              description: '<p>Notes</p>',
              contact_name: 'Alice',
              partner_name: 'Acme',
              email_from: 'alice@acme.test',
              phone: '+15551234',
              city: 'Metropolis',
              state_id: 8,
              country_id: 9,
              partner_id: [5, 'Acme'],
              company_id: 1,
              user_id: 2,
              stage_id: 1,
              team_id: 4,
              type: 'opportunity',
              priority: '2',
              probability: 25,
              expected_revenue: 4000,
              date_deadline: '2026-06-30',
              campaign_id: 12,
              medium_id: 13,
              source_id: 14,
              lost_reason_id: 7,
              color: 3,
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(100);
    expect(state.crmLead).toHaveLength(1);
    expect(state.crmLead[0]).toMatchObject({
      id: 100n,
      name: 'New Deal',
      active: true,
      description: '<p>Notes</p>',
      contactName: 'Alice',
      partnerName: 'Acme',
      emailFrom: 'alice@acme.test',
      phone: '+15551234',
      city: 'Metropolis',
      stateId: 8n,
      countryId: 9n,
      partnerId: 5n,
      companyId: 1n,
      userId: 2n,
      stageId: 1n,
      teamId: 4n,
      type: 'opportunity',
      priority: '2',
      probability: 25,
      expectedRevenue: 4000,
      dateDeadline: new Date('2026-06-30T00:00:00Z'),
      campaignId: 12n,
      mediumId: 13n,
      sourceId: 14n,
      lostReasonId: 7n,
      color: 3,
      wonStatus: 'pending',
    });
    expect(state.crmLead[0]!.dateOpen).toBeInstanceOf(Date);
    expect(state.crmLead[0]!.dateLastStageUpdate).toBeInstanceOf(Date);
    expect(state.crmLead[0]!.dateClosed).toBeNull();
  });

  test('create selects the first visible non-folded stage and respects team restrictions', async () => {
    const { prisma, state } = writeCrmLeadPrisma({
      crmStage: [
        stageRow(1n, { name: { en_US: 'New' }, sequence: 1, fold: false, isWon: false }),
        stageRow(2n, { name: { en_US: 'Team Stage' }, sequence: 0, fold: false, isWon: false }),
        stageRow(3n, { name: { en_US: 'Won' }, sequence: 9, fold: false, isWon: true }),
      ],
      crmStageCrmTeam: [
        { crmStageId: 2n, crmTeamId: 4n },
        { crmStageId: 3n, crmTeamId: 4n },
      ],
    });
    // No team: only unrestricted stages are visible; New (sequence 1) wins.
    expect(
      await callModel(
        prisma,
        { model: 'crm.lead', method: 'create', args: [{ name: 'Unassigned' }] },
        sessionUser,
      ),
    ).toBe(100);
    // Team 4: Team Stage (sequence 0) is the first visible stage.
    expect(
      await callModel(
        prisma,
        {
          model: 'crm.lead',
          method: 'create',
          args: [{ name: 'Team Deal', team_id: 4 }],
        },
        sessionUser,
      ),
    ).toBe(101);
    // Explicit stage restricted to another team is replaced by the visible one.
    expect(
      await callModel(
        prisma,
        {
          model: 'crm.lead',
          method: 'create',
          args: [{ name: 'Forced Stage', stage_id: 3, team_id: 99 }],
        },
        sessionUser,
      ),
    ).toBe(102);
    expect(state.crmLead.map((row) => [row.id, row.stageId])).toEqual([
      [100n, 1n],
      [101n, 2n],
      [102n, 1n],
    ]);
  });

  test('write to a won stage forces active, probability 100, dates and won_status', async () => {
    const { prisma, state } = writeCrmLeadPrisma({ crmLead: [leadRow()] });
    expect(
      await callModel(
        prisma,
        {
          model: 'crm.lead',
          method: 'write',
          args: [[10], { stage_id: 2, active: false, probability: 40 }],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.crmLead[0]).toMatchObject({
      stageId: 2n,
      active: true,
      probability: 100,
      automatedProbability: 100,
      wonStatus: 'won',
    });
    expect(state.crmLead[0]!.dateLastStageUpdate).toBeInstanceOf(Date);
    expect(state.crmLead[0]!.dateClosed).toBeInstanceOf(Date);
  });

  test('write updates assignment and closed dates from explicit values', async () => {
    const { prisma, state } = writeCrmLeadPrisma({ crmLead: [leadRow()] });
    await callModel(
      prisma,
      { model: 'crm.lead', method: 'write', args: [[10], { user_id: false }] },
      sessionUser,
    );
    expect(state.crmLead[0]!.userId).toBeNull();
    expect(state.crmLead[0]!.dateOpen).toBeNull();

    await callModel(
      prisma,
      { model: 'crm.lead', method: 'write', args: [[10], { probability: 0, active: false }] },
      sessionUser,
    );
    expect(state.crmLead[0]!.wonStatus).toBe('lost');
    expect(state.crmLead[0]!.dateClosed).toBeInstanceOf(Date);

    await callModel(
      prisma,
      { model: 'crm.lead', method: 'write', args: [[10], { active: true, probability: 50 }] },
      sessionUser,
    );
    expect(state.crmLead[0]!.wonStatus).toBe('pending');
    expect(state.crmLead[0]!.dateClosed).toBeNull();
  });
});
