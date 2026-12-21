import { describe, expect, test } from 'bun:test';
import {
  computeIsFullyAccessible,
  computeIsVisibleInAgenda,
  computeKanbanStateLabel,
  defaultStageId,
  EVENT_TRACK_STAGE_DEFAULTS,
  resetKanbanStateOnStageChange,
  synchronizeWithStage,
} from '../index';

describe('event.track.stage', () => {
  test('stage defaults and kanban reset', () => {
    expect(EVENT_TRACK_STAGE_DEFAULTS).toEqual({
      sequence: 1,
      legendBlocked: 'Blocked',
      legendDone: 'Ready for Next Stage',
      legendNormal: 'In Progress',
    });
    expect(
      resetKanbanStateOnStageChange({ stageIdInValues: true, kanbanStateInValues: false }),
    ).toBe('normal');
    expect(
      resetKanbanStateOnStageChange({ stageIdInValues: true, kanbanStateInValues: true }),
    ).toBeUndefined();
    expect(
      resetKanbanStateOnStageChange({ stageIdInValues: false, kanbanStateInValues: false }),
    ).toBeUndefined();
  });

  test('default stage is the first of the order', () => {
    expect(defaultStageId([{ id: 3 }, { id: 1 }])).toBe(3);
    expect(defaultStageId([])).toBe(false);
  });

  test('kanban state label picks the matching legend', () => {
    const stage = {
      legendNormal: 'In Progress',
      legendBlocked: 'Blocked',
      legendDone: 'Ready for Next Stage',
    };
    expect(computeKanbanStateLabel({ kanbanState: 'normal', stage })).toBe('In Progress');
    expect(computeKanbanStateLabel({ kanbanState: 'blocked', stage })).toBe('Blocked');
    expect(computeKanbanStateLabel({ kanbanState: 'done', stage })).toBe('Ready for Next Stage');
  });

  test('synchronize with stage publishes or unpublishes', () => {
    expect(synchronizeWithStage({ stageIsFullyAccessible: true, stageIsCancel: true })).toBe(true);
    expect(synchronizeWithStage({ stageIsFullyAccessible: false, stageIsCancel: true })).toBe(
      false,
    );
    expect(
      synchronizeWithStage({ stageIsFullyAccessible: false, stageIsCancel: false }),
    ).toBeUndefined();
  });

  test('agenda visibility and full access keep the current value when undecided', () => {
    expect(
      computeIsVisibleInAgenda({ isCancel: true, isFullyAccessible: true, current: true }),
    ).toBe(false);
    expect(
      computeIsVisibleInAgenda({ isCancel: false, isFullyAccessible: true, current: false }),
    ).toBe(true);
    expect(
      computeIsVisibleInAgenda({ isCancel: false, isFullyAccessible: false, current: true }),
    ).toBe(true);
    expect(
      computeIsFullyAccessible({ isCancel: true, isVisibleInAgenda: true, current: true }),
    ).toBe(false);
    expect(
      computeIsFullyAccessible({ isCancel: false, isVisibleInAgenda: false, current: true }),
    ).toBe(false);
    expect(
      computeIsFullyAccessible({ isCancel: false, isVisibleInAgenda: true, current: true }),
    ).toBe(true);
  });
});
