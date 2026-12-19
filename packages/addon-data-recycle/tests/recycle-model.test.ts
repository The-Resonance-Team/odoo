import { describe, expect, test } from 'bun:test';

import {
  buildOpenRecordsContext,
  checkRecycleAction,
  computeRecycleDomain,
  computeRecycleModelName,
  onchangeRecycleMode,
  planRefreshRecycleAction,
  RECYCLE_MODEL_DEFAULTS,
  shouldOpenRecordsAfterRecycle,
  shouldUnlinkRecycleRecordsOnWrite,
} from '../index';

// Odoo 20 source: data_recycle_model.py:77-103, :227-260.

describe('computeRecycleModelName (data_recycle_model.py:98-103)', () => {
  test('keeps an existing name', () => {
    expect(computeRecycleModelName({ name: 'Servers', resModelName: 'Fetchmail Server' })).toBe(
      'Servers',
    );
  });

  test('falls back to the model label, else the empty string', () => {
    expect(computeRecycleModelName({ name: '', resModelName: 'Fetchmail Server' })).toBe(
      'Fetchmail Server',
    );
    expect(computeRecycleModelName({ name: null, resModelName: null })).toBe('');
    expect(computeRecycleModelName({ name: '', resModelName: '' })).toBe('');
  });
});

describe('computeRecycleDomain (data_recycle_model.py:94-96)', () => {
  test('always resets to the empty domain', () => {
    expect(computeRecycleDomain()).toBe('[]');
  });
});

describe('checkRecycleAction (data_recycle_model.py:77-81)', () => {
  test('archiving requires the active field', () => {
    expect(checkRecycleAction({ recycleAction: 'archive', hasActiveField: false })).toBe(
      "This model doesn't manage archived records. Only deletion is possible.",
    );
    expect(checkRecycleAction({ recycleAction: 'archive', hasActiveField: true })).toBeNull();
  });

  test('deleting needs no active field', () => {
    expect(checkRecycleAction({ recycleAction: 'unlink', hasActiveField: false })).toBeNull();
  });
});

describe('onchangeRecycleMode (data_recycle_model.py:83-92)', () => {
  test('automatic mode returns the exact warning', () => {
    expect(onchangeRecycleMode('automatic')).toEqual({
      title: 'Automatic Mode',
      message:
        'When enabling automatic mode your rules will run periodically without manual validation. ' +
        'Please note that these changes are permanent and cannot be reversed.',
    });
  });

  test('manual mode returns nothing', () => {
    expect(onchangeRecycleMode('manual')).toBeNull();
  });
});

describe('shouldUnlinkRecycleRecordsOnWrite (data_recycle_model.py:227-230)', () => {
  test('is true only when active is written falsy', () => {
    expect(shouldUnlinkRecycleRecordsOnWrite({ active: false })).toBe(true);
    expect(shouldUnlinkRecycleRecordsOnWrite({ active: null })).toBe(true);
    expect(shouldUnlinkRecycleRecordsOnWrite({ active: true })).toBe(false);
    expect(shouldUnlinkRecycleRecordsOnWrite({})).toBe(false);
  });
});

describe('open records action (data_recycle_model.py:232-242)', () => {
  test('merges the rule into the action context, overriding it', () => {
    expect(
      buildOpenRecordsContext({ searchpanel_default_recycle_model_id: 9, other: 1 }, 5),
    ).toEqual({ searchpanel_default_recycle_model_id: 5, other: 1 });
  });

  test('manual mode opens the suggestions after recycling', () => {
    expect(shouldOpenRecordsAfterRecycle('manual')).toBe(true);
    expect(shouldOpenRecordsAfterRecycle('automatic')).toBe(false);
  });
});

describe('planRefreshRecycleAction (data_recycle_model.py:244-260)', () => {
  test('keeps the search panel selection and targets the main area', () => {
    expect(planRefreshRecycleAction({ actionContext: { other: 1 }, recycleModelId: 5 })).toEqual({
      context: { other: 1, searchpanel_default_recycle_model_id: 5 },
      target: 'main',
    });
  });

  test('a falsy id is not written', () => {
    expect(planRefreshRecycleAction({ actionContext: {}, recycleModelId: null })).toEqual({
      context: {},
      target: 'main',
    });
    expect(planRefreshRecycleAction({ actionContext: {}, recycleModelId: 0 })).toEqual({
      context: {},
      target: 'main',
    });
  });

  test('an absent context is an empty mapping', () => {
    expect(planRefreshRecycleAction({})).toEqual({ context: {}, target: 'main' });
  });
});

describe('RECYCLE_MODEL_DEFAULTS (data_recycle_model.py:24-70)', () => {
  test('matches the field defaults', () => {
    expect(RECYCLE_MODEL_DEFAULTS).toEqual({
      recycleMode: 'manual',
      recycleAction: 'unlink',
      timeFieldDelta: 1,
      timeFieldDeltaUnit: 'months',
      notifyFrequency: 1,
      notifyFrequencyPeriod: 'weeks',
    });
  });
});
