import { describe, expect, test } from 'bun:test';
import { ForbiddenException } from '@nestjs/common';

import { callModel } from './web.orm';
import { leadRow, sessionUser, writeCrmLeadPrisma } from './web.crm-lead.spec-support';
import { crmLeadWrites } from './web.writes.crm-lead';

const newLead = {
  model: 'crm.lead',
  method: 'create',
  args: [{ name: 'A Lead' }],
};

describe('crm.lead strict validation and session policy', () => {
  test('write requires an authenticated, non-public session', async () => {
    const { prisma } = writeCrmLeadPrisma({
      crmLead: [leadRow()],
      userRole: [{ userId: 1n, roleId: 4n }],
    });
    await expect(
      callModel(prisma, { model: 'crm.lead', method: 'write', args: [[10], { name: 'X' }] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      callModel(prisma, { model: 'crm.lead', method: 'write', args: [[10], { name: 'X' }] }, 1n),
    ).rejects.toThrow('the public user cannot write records');
    expect(crmLeadWrites.policy).toBe('internal');
    expect(
      await callModel(
        prisma,
        { model: 'crm.lead', method: 'write', args: [[10], { name: 'X' }] },
        sessionUser,
      ),
    ).toBe(true);
  });

  test.each([
    [{ nope: 1 }, 'crm.lead has no field nope'],
    [{ display_name: 'X' }, 'crm.lead.display_name is not writable'],
    [{ won_status: 'won' }, 'crm.lead.won_status is not writable'],
    [{ date_open: '2026-01-01 00:00:00' }, 'crm.lead.date_open is not writable'],
    [{ date_closed: '2026-01-01 00:00:00' }, 'crm.lead.date_closed is not writable'],
    [{ create_date: '2026-01-01 00:00:00' }, 'crm.lead.create_date is not writable'],
    [{ write_date: '2026-01-01 00:00:00' }, 'crm.lead.write_date is not writable'],
    [{ name: 5 }, 'crm.lead.name expects a string'],
    [{ active: 'yes' }, 'crm.lead.active expects a boolean'],
    [{ color: 1.5 }, 'crm.lead.color expects an integer'],
    [{ probability: '30' }, 'crm.lead.probability expects a finite number'],
    [{ probability: -1 }, 'crm.lead.probability must be between 0 and 100'],
    [{ probability: 101 }, 'crm.lead.probability must be between 0 and 100'],
    [{ type: 'unknown' }, 'crm.lead.type is not one of lead, opportunity'],
    [{ priority: '9' }, 'crm.lead.priority is not one of 0, 1, 2, 3'],
    [{ date_deadline: '2026-02-30' }, 'crm.lead.date_deadline is not a valid date'],
    [{ date_deadline: 123 }, 'crm.lead.date_deadline expects an Odoo date string or false'],
    [{ stage_id: 'bad' }, 'crm.lead.stage_id expects an id, [id, name] or false'],
  ])('rejects invalid write values %j with 400', async (values, message) => {
    const { prisma, state } = writeCrmLeadPrisma({ crmLead: [leadRow()] });
    await expect(
      callModel(prisma, { model: 'crm.lead', method: 'write', args: [[10], values] }, sessionUser),
    ).rejects.toThrow(message);
    expect(state.crmLead[0]?.name).toBe('Big Deal');
  });

  test('create requires name and validates values before any SQL', async () => {
    const { prisma, state } = writeCrmLeadPrisma();
    await expect(
      callModel(prisma, { ...newLead, args: [{ type: 'opportunity' }] }, sessionUser),
    ).rejects.toThrow('crm.lead.name is required');
    await expect(
      callModel(prisma, { ...newLead, args: [{ name: 'Bad', probability: 120 }] }, sessionUser),
    ).rejects.toThrow('crm.lead.probability must be between 0 and 100');
    expect(state.crmLead).toHaveLength(0);
  });

  test('won-stage validity rejects explicit non-100 probability and rolls back', async () => {
    const { prisma, state } = writeCrmLeadPrisma({
      crmLead: [leadRow({ stageId: 2n, probability: 100, wonStatus: 'won' })],
    });
    await expect(
      callModel(
        prisma,
        {
          model: 'crm.lead',
          method: 'write',
          args: [[10], { name: 'Should Roll Back', probability: 40 }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('A lead in a Won stage cannot be lost');
    expect(state.crmLead[0]?.name).toBe('Big Deal');
    expect(state.crmLead[0]?.probability).toBe(100);

    const fresh = writeCrmLeadPrisma();
    await expect(
      callModel(
        fresh.prisma,
        { ...newLead, args: [{ name: 'Won Create', stage_id: 2, probability: 40 }] },
        sessionUser,
      ),
    ).rejects.toThrow('A lead in a Won stage cannot be lost');
    expect(fresh.state.crmLead).toHaveLength(0);
  });

  test('tag_ids commands validate tuples, comodel fields, required names and related ids', async () => {
    const { prisma, state } = writeCrmLeadPrisma({ crmLead: [leadRow()] });
    await expect(
      callModel(
        prisma,
        {
          model: 'crm.lead',
          method: 'write',
          args: [[10], { tag_ids: [[9, 0, 0]] }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('unknown x2many command opcode 9');
    await expect(
      callModel(
        prisma,
        {
          model: 'crm.lead',
          method: 'write',
          args: [[10], { tag_ids: [[0, 0, { name: 'Bad', nope: 1 }]] }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('has no field nope');
    await expect(
      callModel(
        prisma,
        {
          model: 'crm.lead',
          method: 'write',
          args: [[10], { tag_ids: [[0, 0, { color: 2 }]] }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('crmTag values for crm.lead.tag_ids.name is required');
    await expect(
      callModel(
        prisma,
        {
          model: 'crm.lead',
          method: 'write',
          args: [[10], { tag_ids: [[4, 999, 0]] }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('references unknown related record id(s) 999');
    expect(state.crmLeadTag).toHaveLength(0);
    expect(state.crmTag).toHaveLength(3);
  });

  test('a failure applying tag commands rolls back the parent create and web_save', async () => {
    const first = writeCrmLeadPrisma({
      onTagLink: () => {
        throw new Error('simulated link failure');
      },
    });
    await expect(
      callModel(
        first.prisma,
        {
          ...newLead,
          args: [{ name: 'Rolled Back', tag_ids: [[0, 0, { name: 'Orphan Tag' }]] }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('simulated link failure');
    expect(first.state.crmLead).toHaveLength(0);
    expect(first.state.crmTag.map((tag) => tag.name)).toEqual([
      { en_US: 'VIP' },
      { en_US: 'New Lead' },
      { en_US: 'Partner' },
    ]);
    expect(first.state.crmLeadTag).toHaveLength(0);

    const second = writeCrmLeadPrisma({
      crmLead: [leadRow()],
      onTagLink: () => {
        throw new Error('simulated web_save failure');
      },
    });
    await expect(
      callModel(
        second.prisma,
        {
          model: 'crm.lead',
          method: 'web_save',
          args: [[10], { name: 'Not Saved', tag_ids: [[4, 10, 0]] }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('simulated web_save failure');
    expect(second.state.crmLead[0]?.name).toBe('Big Deal');
    expect(second.state.crmLeadTag).toHaveLength(0);
  });
});
