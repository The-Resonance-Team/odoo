import { describe, expect, test } from 'bun:test';

import { planProjectStageSms, planTaskStageSms, shouldSendSmsOnStageWrite } from '../index';
import type { StageSmsRecord, TaskStageSmsRecord } from '../index';

// Odoo 20 source: odoo-old/addons/project_sms/models/project_project.py and
// project_task.py. Odoo cases: project_sms/tests/test_project_sharing.py
// test_portal_user_can_change_stage_with_sms_template (:35-63) writes a
// project and a task stage with a template and asserts the SMS gateway sent
// one SMS to the partner phone; a stage without template sends nothing.

const project = (overrides: Partial<StageSmsRecord> = {}): StageSmsRecord => ({
  id: 1n,
  partnerId: 11n,
  stageId: 21n,
  stageSmsTemplateId: 31n,
  ...overrides,
});

const task = (overrides: Partial<TaskStageSmsRecord> = {}): TaskStageSmsRecord => ({
  id: 2n,
  partnerId: 12n,
  stageId: 22n,
  stageSmsTemplateId: 32n,
  isTemplate: false,
  ...overrides,
});

describe('planProjectStageSms (project_project.py:10-16)', () => {
  test('a project with partner, stage and template sends to its partner', () => {
    // :12-16 template=stage_id.sms_template_id, partner_ids=partner_id.ids
    expect(planProjectStageSms([project()])).toEqual([
      { recordId: 1n, templateId: 31n, partnerIds: [11n] },
    ]);
  });

  test('a missing partner, stage or template sends nothing', () => {
    // :12 the three truthiness checks.
    expect(planProjectStageSms([project({ partnerId: null })])).toEqual([]);
    expect(planProjectStageSms([project({ stageId: null })])).toEqual([]);
    expect(planProjectStageSms([project({ stageSmsTemplateId: null })])).toEqual([]);
  });

  test('each matching project keeps the input order', () => {
    const plans = planProjectStageSms([
      project({ id: 2n }),
      project({ id: 1n, stageSmsTemplateId: null }),
      project({ id: 3n }),
    ]);
    expect(plans.map((plan) => plan.recordId)).toEqual([2n, 3n]);
  });
});

describe('planTaskStageSms (project_task.py:10-16)', () => {
  test('a task with partner, stage and template sends to its partner', () => {
    expect(planTaskStageSms([task()])).toEqual([
      { recordId: 2n, templateId: 32n, partnerIds: [12n] },
    ]);
  });

  test('a template task sends nothing', () => {
    // :12 and not task.is_template
    expect(planTaskStageSms([task({ isTemplate: true })])).toEqual([]);
  });

  test('a missing partner, stage or template sends nothing', () => {
    expect(planTaskStageSms([task({ partnerId: null })])).toEqual([]);
    expect(planTaskStageSms([task({ stageId: null })])).toEqual([]);
    expect(planTaskStageSms([task({ stageSmsTemplateId: null })])).toEqual([]);
  });
});

describe('shouldSendSmsOnStageWrite (write, project_project.py:24-27 and project_task.py:24-29)', () => {
  test('a stage write triggers the SMS', () => {
    expect(shouldSendSmsOnStageWrite({ stage_id: 5n })).toBe(true);
  });

  test('writing the same stage still triggers it', () => {
    // The check is on the written keys, not on a changed value.
    expect(shouldSendSmsOnStageWrite({ stage_id: 21n })).toBe(true);
  });

  test('another field does not trigger it', () => {
    expect(shouldSendSmsOnStageWrite({ name: 'x' })).toBe(false);
    expect(shouldSendSmsOnStageWrite({})).toBe(false);
  });

  test('a stage key with an empty value still triggers it', () => {
    // 'stage_id' in vals is true for a falsy value too.
    expect(shouldSendSmsOnStageWrite({ stage_id: false })).toBe(true);
  });
});
