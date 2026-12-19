import { describe, expect, test } from 'bun:test';

import {
  CRITICAL_FIELDS,
  FULL_UPDATE,
  RANGE_FIELDS,
  actionServerIdsToRemove,
  checkTriggerFields,
  executionOrder,
  hasTriggerOnchange,
  planAutomationProcess,
  planFilter,
  updateKindsForChangedFields,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_automation/models/base_automation.py.

describe('write update decisions (:114-116, :491-503)', () => {
  test('the critical and range field lists are transcribed', () => {
    expect(CRITICAL_FIELDS).toEqual(['model_id', 'active', 'trigger', 'on_change_field_ids']);
    expect(RANGE_FIELDS).toEqual(['trg_date_range', 'trg_date_range_type']);
    expect(FULL_UPDATE).toEqual({ cron: true, registry: true });
  });

  test('a critical field updates the cron and the registry', () => {
    expect(updateKindsForChangedFields(['trigger'])).toEqual({ cron: true, registry: true });
    expect(updateKindsForChangedFields(['name', 'active'])).toEqual({
      cron: true,
      registry: true,
    });
  });

  test('a range field updates only the cron', () => {
    expect(updateKindsForChangedFields(['trg_date_range'])).toEqual({
      cron: true,
      registry: false,
    });
    expect(updateKindsForChangedFields(['trg_date_range_type'])).toEqual({
      cron: true,
      registry: false,
    });
  });

  test('anything else updates nothing, and a critical field wins over a range one', () => {
    expect(updateKindsForChangedFields(['name'])).toEqual({ cron: false, registry: false });
    expect(updateKindsForChangedFields([])).toEqual({ cron: false, registry: false });
    expect(updateKindsForChangedFields(['trg_date_range', 'model_id'])).toEqual({
      cron: true,
      registry: true,
    });
  });
});

describe('_has_trigger_onchange (:475-479)', () => {
  test('needs an active on_change rule that watches fields', () => {
    expect(
      hasTriggerOnchange([{ active: true, trigger: 'on_change', onchangeFieldCount: 2 }]),
    ).toBe(true);
    expect(
      hasTriggerOnchange([{ active: false, trigger: 'on_change', onchangeFieldCount: 2 }]),
    ).toBe(false);
    expect(hasTriggerOnchange([{ active: true, trigger: 'on_write', onchangeFieldCount: 2 }])).toBe(
      false,
    );
    expect(
      hasTriggerOnchange([{ active: true, trigger: 'on_change', onchangeFieldCount: 0 }]),
    ).toBe(false);
    expect(hasTriggerOnchange([])).toBe(false);
  });
});

describe('checkTriggerFields (_check_trigger_fields :825-842)', () => {
  const oldValues = new Map<number, Record<string, unknown>>([[1, { name: 'A', tag_ids: [1, 2] }]]);

  test('no watched fields means every field is an implicit trigger', () => {
    expect(
      checkTriggerFields({
        triggerFieldNames: [],
        oldValues,
        recordId: 1,
        currentValues: { name: 'B' },
      }),
    ).toBe(true);
  });

  test('a create (old values None) counts every field as modified', () => {
    expect(
      checkTriggerFields({
        triggerFieldNames: ['name'],
        oldValues: null,
        recordId: 1,
        currentValues: { name: 'A' },
      }),
    ).toBe(true);
  });

  test('on write only a watched field present in the old values and changed counts', () => {
    const check = (names: string[], current: Record<string, unknown>) =>
      checkTriggerFields({
        triggerFieldNames: names,
        oldValues,
        recordId: 1,
        currentValues: current,
      });
    expect(check(['name'], { name: 'A' })).toBe(false);
    expect(check(['name'], { name: 'B' })).toBe(true);
    // not in the old values (an empty write does not read it)
    expect(check(['vat'], { vat: 'X' })).toBe(false);
    // one changed watched field is enough
    expect(check(['name', 'tag_ids'], { name: 'A', tag_ids: [1, 2] })).toBe(false);
    expect(check(['name', 'tag_ids'], { name: 'A', tag_ids: [2, 1] })).toBe(true);
  });
});

describe('planAutomationProcess (_process :759-823)', () => {
  test('nothing left when every record is already done', () => {
    expect(
      planAutomationProcess({
        automationId: 7,
        recordIds: [1, 2],
        done: new Map([[7, [1, 2]]]),
        feedback: false,
        checkTriggerFields: () => true,
      }),
    ).toBeUndefined();
  });

  test('skips done records, checks the rest and keeps only the passing ones done', () => {
    const done = new Map<number, readonly number[]>([[7, [2]]]);
    const checked: number[] = [];
    const plan = planAutomationProcess({
      automationId: 7,
      recordIds: [1, 2, 3],
      done,
      feedback: false,
      checkTriggerFields: (recordId) => {
        checked.push(recordId);
        return recordId !== 2;
      },
    });
    expect(checked).toEqual([1, 3]);
    expect(plan?.recordIds).toEqual([1, 3]);
    expect(plan?.done.get(7)).toEqual([2, 1, 3]);
    // a non-feedback run copies the state
    expect(done.get(7)).toEqual([2]);
  });

  test('a feedback run mutates the shared state in place', () => {
    const done = new Map<number, readonly number[]>([[7, [2]]]);
    const plan = planAutomationProcess({
      automationId: 7,
      recordIds: [1, 3],
      done,
      feedback: true,
      checkTriggerFields: () => true,
    });
    expect(plan?.done).toBe(done);
    expect(done.get(7)).toEqual([2, 1, 3]);
  });
});

describe('executionOrder (_process action loop :795-821)', () => {
  test('actions in order, each over the records in order', () => {
    expect(executionOrder([10, 20], [1, 2])).toEqual([
      { actionId: 10, recordId: 1 },
      { actionId: 10, recordId: 2 },
      { actionId: 20, recordId: 1 },
      { actionId: 20, recordId: 2 },
    ]);
    expect(executionOrder([], [1])).toEqual([]);
    expect(executionOrder([10], [])).toEqual([]);
  });
});

describe('the filter decision (_filter_pre / _filter_post :721-747)', () => {
  test('applies only when the domain is set and there are records', () => {
    expect(planFilter([], 2, true)).toEqual({ apply: true, feedback: true, domain: [] });
    expect(planFilter(false, 2, true)).toEqual({ apply: false, feedback: false, domain: false });
    expect(planFilter([['name', '=', 'x']], 0, true)).toEqual({
      apply: false,
      feedback: false,
      domain: [['name', '=', 'x']],
    });
    expect(planFilter([['name', '=', 'x']], 2, false)).toEqual({
      apply: true,
      feedback: false,
      domain: [['name', '=', 'x']],
    });
  });
});

describe('_compute_action_server_ids (:312-321)', () => {
  test('removes the actions of another model when the rule has a model', () => {
    const actions: { id: number; modelId: number | false }[] = [
      { id: 1, modelId: 3 },
      { id: 2, modelId: 4 },
      { id: 3, modelId: false },
    ];
    expect(actionServerIdsToRemove(3, actions)).toEqual([2, 3]);
    expect(actionServerIdsToRemove(false, actions)).toEqual([]);
    expect(actionServerIdsToRemove(4, [{ id: 1, modelId: 4 }])).toEqual([]);
  });
});
