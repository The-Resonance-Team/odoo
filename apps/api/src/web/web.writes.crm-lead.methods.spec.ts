import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { leadRow, sessionUser, writeCrmLeadPrisma } from './web.crm-lead.spec-support';

describe('crm.lead generic write methods and tag_ids commands', () => {
  test('web_save creates and writes in one transaction, projecting tag_ids', async () => {
    const { prisma, state } = writeCrmLeadPrisma();
    const created = await callModel(
      prisma,
      {
        model: 'crm.lead',
        method: 'web_save',
        args: [
          [],
          {
            name: 'Web Lead',
            tag_ids: [
              [0, 0, { name: 'Fresh', color: 5 }],
              [4, 10, 0],
            ],
          },
          { name: {}, stage_id: {}, tag_ids: {}, won_status: {} },
        ],
      },
      sessionUser,
    );
    expect(created).toEqual([
      {
        id: 100,
        name: 'Web Lead',
        stage_id: [1, 'New'],
        tag_ids: [101, 10],
        won_status: 'pending',
      },
    ]);
    expect(state.crmTag.find((tag) => tag.id === 101n)).toMatchObject({
      name: { en_US: 'Fresh' },
      color: 5,
    });
    expect(state.crmLeadTag).toEqual([
      { leadId: 100n, tagId: 101n },
      { leadId: 100n, tagId: 10n },
    ]);

    const updated = await callModel(
      prisma,
      {
        model: 'crm.lead',
        method: 'web_save',
        args: [
          [100],
          {
            name: 'Updated Lead',
            tag_ids: [
              [6, 0, [11, 12]],
              [1, 11, { name: 'New Lead Renamed' }],
            ],
          },
          { name: {}, tag_ids: {} },
        ],
      },
      sessionUser,
    );
    expect(updated).toEqual([{ id: 100, name: 'Updated Lead', tag_ids: [11, 12] }]);
    expect(state.crmTag.find((tag) => tag.id === 11n)?.name).toEqual({
      en_US: 'New Lead Renamed',
    });
  });

  test('generic copy, name_create, archive/toggle_active and unlink methods', async () => {
    const { prisma, state } = writeCrmLeadPrisma({ crmLead: [leadRow()] });
    expect(
      await callModel(
        prisma,
        { model: 'crm.lead', method: 'name_create', args: ['Named Lead'] },
        sessionUser,
      ),
    ).toEqual([100, 'Named Lead']);

    expect(
      await callModel(
        prisma,
        { model: 'crm.lead', method: 'copy', args: [[10], { name: 'Copy' }] },
        sessionUser,
      ),
    ).toBe(101);
    expect(state.crmLead.find((row) => row.id === 101n)).toMatchObject({
      name: 'Copy',
      probability: 30,
      stageId: 1n,
      wonStatus: 'pending',
    });

    await callModel(
      prisma,
      { model: 'crm.lead', method: 'write', args: [[10], { probability: 0 }] },
      sessionUser,
    );
    expect(
      await callModel(
        prisma,
        { model: 'crm.lead', method: 'action_archive', args: [[10]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.crmLead.find((row) => row.id === 10n)?.wonStatus).toBe('lost');

    expect(
      await callModel(
        prisma,
        { model: 'crm.lead', method: 'toggle_active', args: [[10]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.crmLead.find((row) => row.id === 10n)?.active).toBe(true);
    expect(state.crmLead.find((row) => row.id === 10n)?.wonStatus).toBe('pending');

    expect(
      await callModel(
        prisma,
        { model: 'crm.lead', method: 'web_unlink', args: [[100]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(
      await callModel(
        prisma,
        { model: 'crm.lead', method: 'unlink', args: [[10, 101]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.crmLead).toHaveLength(0);
  });
});
