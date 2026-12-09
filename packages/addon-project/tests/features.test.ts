import { describe, expect, test } from 'bun:test';

import {
  PROJECT_FEATURES_MAPPING,
  computeFeaturesEnabled,
  computeProjectGroupChange,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_project.py
//   _check_project_group_with_field :908-933,
//   _get_project_features_mapping :935-941, check_features_enabled :943-959.

describe('PROJECT_FEATURES_MAPPING (project_project.py:935-941)', () => {
  test('maps each project feature to its group', () => {
    expect(PROJECT_FEATURES_MAPPING).toEqual({
      allow_task_dependencies: 'project.group_project_task_dependencies',
      allow_milestones: 'project.group_project_milestone',
      allow_recurring_tasks: 'project.group_project_recurring_tasks',
    });
  });
});

describe('computeProjectGroupChange (project_project.py:908-933)', () => {
  test('adds the group when a project enables the field', () => {
    expect(computeProjectGroupChange(false, true)).toBe('add');
  });

  test('removes the group when no project enables the field', () => {
    expect(computeProjectGroupChange(true, false)).toBe('remove');
  });

  test('no change when the group and the field agree', () => {
    expect(computeProjectGroupChange(true, true)).toBeNull();
    expect(computeProjectGroupChange(false, false)).toBeNull();
  });
});

describe('computeFeaturesEnabled (project_project.py:943-959)', () => {
  const groupFlags = {
    'project.group_project_task_dependencies': true,
    'project.group_project_milestone': false,
    'project.group_project_recurring_tasks': true,
  };

  test('without the project user group nothing is enabled', () => {
    expect(computeFeaturesEnabled({ hasProjectUserGroup: false, groupFlags })).toEqual({});
  });

  test('every feature is reported with its group flag', () => {
    expect(computeFeaturesEnabled({ hasProjectUserGroup: true, groupFlags })).toEqual({
      allow_task_dependencies: true,
      allow_milestones: false,
      allow_recurring_tasks: true,
    });
  });

  test('only the updated features are reported', () => {
    expect(
      computeFeaturesEnabled({
        hasProjectUserGroup: true,
        groupFlags,
        updatedFeatures: ['allow_milestones'],
      }),
    ).toEqual({ allow_milestones: false });
  });

  test('a missing group flag is disabled', () => {
    expect(
      computeFeaturesEnabled({
        hasProjectUserGroup: true,
        groupFlags: {},
        updatedFeatures: ['allow_task_dependencies'],
      }),
    ).toEqual({ allow_task_dependencies: false });
  });
});
