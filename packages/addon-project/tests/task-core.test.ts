import { describe, expect, test } from 'bun:test';

import {
  computeTaskDisplayInProject,
  computeTaskDisplayName,
  computeTaskIsClosed,
  computeTaskPersonalStageId,
  computeTaskProjectId,
  computeTaskState,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_task.py.
//   _compute_project_id         :365-372
//   _compute_display_in_project :375-379
//   _compute_display_name       :389-395
//   _compute_state              :398-411
//   _compute_is_closed          :414-416
//   _compute_personal_stage_id  :462-467

describe('computeTaskProjectId', () => {
  const base = {
    projectId: 1 as number | null,
    parentId: null as number | null,
    parentProjectId: null as number | null,
    displayInProject: true,
    isTemplate: false,
  };

  test('a hidden sub-task follows its parent project', () => {
    expect(
      computeTaskProjectId({
        ...base,
        parentId: 2,
        parentProjectId: 3,
        displayInProject: false,
      }),
    ).toBe(3);
  });

  test('a displayed task keeps its project', () => {
    expect(computeTaskProjectId({ ...base, parentId: 2, parentProjectId: 3 })).toBe(1);
  });

  test('a private parent keeps the project of a non-template task', () => {
    expect(
      computeTaskProjectId({
        ...base,
        parentId: 2,
        parentProjectId: null,
        displayInProject: false,
      }),
    ).toBe(1);
  });

  test('a template follows a private parent into no project', () => {
    expect(
      computeTaskProjectId({
        ...base,
        parentId: 2,
        parentProjectId: null,
        displayInProject: false,
        isTemplate: true,
      }),
    ).toBeNull();
  });

  test('a task without parent keeps its project', () => {
    expect(computeTaskProjectId({ ...base, displayInProject: false })).toBe(1);
  });

  test('an equal parent project changes nothing', () => {
    expect(
      computeTaskProjectId({
        ...base,
        parentId: 2,
        parentProjectId: 1,
        displayInProject: false,
      }),
    ).toBe(1);
  });
});

describe('computeTaskDisplayInProject', () => {
  test('a task without project is displayed', () => {
    expect(computeTaskDisplayInProject({ projectId: null, parentId: 2, parentProjectId: 2 })).toBe(
      true,
    );
  });

  test('a task without parent is displayed', () => {
    expect(
      computeTaskDisplayInProject({ projectId: 1, parentId: null, parentProjectId: null }),
    ).toBe(true);
  });

  test('a task in the same project as its parent is not displayed', () => {
    expect(computeTaskDisplayInProject({ projectId: 1, parentId: 2, parentProjectId: 1 })).toBe(
      false,
    );
  });

  test('a task in another project than its parent is displayed', () => {
    expect(computeTaskDisplayInProject({ projectId: 1, parentId: 2, parentProjectId: 3 })).toBe(
      true,
    );
  });
});

describe('computeTaskDisplayName', () => {
  const base = {
    baseDisplayName: 'Task',
    name: 'Task',
    projectId: 1 as number | null,
    projectName: 'Project',
    formattedDisplayName: true,
    showMutedProject: true,
  };

  test('both context flags format the name with the project', () => {
    expect(computeTaskDisplayName(base)).toBe('Task \t --Project--');
  });

  test('a missing context flag keeps the base display name', () => {
    expect(computeTaskDisplayName({ ...base, formattedDisplayName: false })).toBe('Task');
    expect(computeTaskDisplayName({ ...base, showMutedProject: false })).toBe('Task');
  });

  test('a task without project keeps the base display name', () => {
    expect(computeTaskDisplayName({ ...base, projectId: null })).toBe('Task');
  });
});

describe('computeTaskState', () => {
  const base = {
    state: '01_in_progress',
    allowTaskDependencies: true,
    dependOnStates: [] as string[],
  };

  test('an open task blocked by an open dependency waits', () => {
    expect(computeTaskState({ ...base, dependOnStates: ['01_in_progress'] })).toBe(
      '04_waiting_normal',
    );
  });

  test('a task blocked by a closed dependency does not wait', () => {
    expect(computeTaskState({ ...base, dependOnStates: ['1_done', '1_canceled'] })).toBe(
      '01_in_progress',
    );
  });

  test('a done task stays done when blocked', () => {
    expect(computeTaskState({ ...base, state: '1_done', dependOnStates: ['01_in_progress'] })).toBe(
      '1_done',
    );
  });

  test('a canceled task stays canceled when blocked', () => {
    expect(
      computeTaskState({ ...base, state: '1_canceled', dependOnStates: ['01_in_progress'] }),
    ).toBe('1_canceled');
  });

  test('a waiting task without blocking dependencies goes back to in progress', () => {
    expect(computeTaskState({ ...base, state: '04_waiting_normal' })).toBe('01_in_progress');
    expect(
      computeTaskState({ ...base, state: '04_waiting_normal', dependOnStates: ['1_done'] }),
    ).toBe('01_in_progress');
  });

  test('dependencies are ignored when the task does not allow them', () => {
    expect(
      computeTaskState({
        ...base,
        allowTaskDependencies: false,
        dependOnStates: ['01_in_progress'],
      }),
    ).toBe('01_in_progress');
  });

  test('any other state is untouched', () => {
    expect(computeTaskState({ ...base, state: '02_changes_requested' })).toBe(
      '02_changes_requested',
    );
  });
});

describe('computeTaskIsClosed', () => {
  test('done and canceled are closed', () => {
    expect(computeTaskIsClosed('1_done')).toBe(true);
    expect(computeTaskIsClosed('1_canceled')).toBe(true);
  });

  test('open and waiting states are not closed', () => {
    expect(computeTaskIsClosed('01_in_progress')).toBe(false);
    expect(computeTaskIsClosed('04_waiting_normal')).toBe(false);
  });
});

describe('computeTaskPersonalStageId', () => {
  test('a task without a personal stage gets none', () => {
    expect(computeTaskPersonalStageId(1, [])).toBeNull();
  });

  test('the personal stage of the task is assigned', () => {
    expect(
      computeTaskPersonalStageId(1, [
        { taskId: 1, personalStageId: 5 },
        { taskId: 2, personalStageId: 6 },
      ]),
    ).toBe(5);
  });

  test('the last personal stage wins', () => {
    expect(
      computeTaskPersonalStageId(1, [
        { taskId: 1, personalStageId: 5 },
        { taskId: 1, personalStageId: 7 },
      ]),
    ).toBe(7);
  });
});
