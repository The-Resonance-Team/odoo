import { describe, expect, test } from 'bun:test';

import {
  STATUS_COLOR,
  computeAccessInstructionMessage,
  computeCollaboratorCount,
  computeLastUpdateColor,
  computeLastUpdateStatus,
  computeShowRatings,
  computeTaskCompletionPercentage,
  computeUpdateCounts,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_project.py:378-488,
// :1272-1274 and project_update.py:9-18 (STATUS_COLOR).

describe('last update status and color (project_project.py:378-386)', () => {
  test('STATUS_COLOR matches project_update.py:9-18', () => {
    expect(STATUS_COLOR).toEqual({
      on_track: 20,
      at_risk: 22,
      off_track: 23,
      on_hold: 21,
      done: 24,
      to_define: 0,
    });
  });

  test('no update defaults to to_define', () => {
    expect(computeLastUpdateStatus(null)).toBe('to_define');
    expect(computeLastUpdateStatus('at_risk')).toBe('at_risk');
  });

  test('the color follows the status, grey when unset or unknown', () => {
    expect(computeLastUpdateColor('at_risk')).toBe(22);
    expect(computeLastUpdateColor('done')).toBe(24);
    expect(computeLastUpdateColor(null)).toBe(0);
    expect(computeLastUpdateColor('unknown')).toBe(0);
  });
});

describe('computeTaskCompletionPercentage (project_project.py:1272-1274)', () => {
  test('no task is zero, not a division by zero', () => {
    expect(computeTaskCompletionPercentage(0, 0)).toBe(0);
  });

  test('closed over total', () => {
    expect(computeTaskCompletionPercentage(4, 1)).toBe(0.25);
    expect(computeTaskCompletionPercentage(4, 4)).toBe(1);
  });
});

describe('computeUpdateCounts (project_project.py:467-477)', () => {
  test('counts updates per project with a zero default', () => {
    expect(
      computeUpdateCounts({
        projectIds: [1n, 2n, 3n],
        updates: [{ projectId: 1n }, { projectId: 1n }, { projectId: 2n }],
      }),
    ).toEqual(
      new Map([
        [1n, 2],
        [2n, 1],
        [3n, 0],
      ]),
    );
  });
});

describe('computeShowRatings (project_project.py:479-488)', () => {
  test('a project shows ratings when a linked task type is rating active', () => {
    const shown = computeShowRatings(
      [1n, 2n],
      [
        { projectIds: [1n], ratingActive: true },
        { projectIds: [2n], ratingActive: false },
        { projectIds: [9n], ratingActive: true },
      ],
    );
    expect([...shown]).toEqual([1n]);
  });

  test('no active type hides ratings', () => {
    expect(computeShowRatings([1n], [{ projectIds: [1n], ratingActive: false }]).size).toBe(0);
  });
});

describe('computeCollaboratorCount (project_project.py:443-453)', () => {
  test('only portal and invited-user projects count collaborators', () => {
    expect(
      computeCollaboratorCount({
        projects: [
          { id: 1n, privacyVisibility: 'portal' },
          { id: 2n, privacyVisibility: 'followers' },
          { id: 3n, privacyVisibility: 'invited_users' },
        ],
        collaborators: [{ projectId: 1n }, { projectId: 2n }, { projectId: 1n }],
      }),
    ).toEqual(
      new Map([
        [1n, 2],
        [2n, 0],
        [3n, 0],
      ]),
    );
  });
});

describe('computeAccessInstructionMessage (project_project.py:455-465)', () => {
  test('each visibility has its message', () => {
    expect(computeAccessInstructionMessage('portal')).toContain('Invite portal users');
    expect(computeAccessInstructionMessage('followers')).toContain('team members');
    expect(computeAccessInstructionMessage('invited_users')).toContain('invite portal users');
    expect(computeAccessInstructionMessage('employees')).toBe('');
  });
});
