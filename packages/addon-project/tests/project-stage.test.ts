import { describe, expect, test } from 'bun:test';

import {
  checkStageCompanyChange,
  selectProjectsByStage,
  selectStageForCompany,
  shouldOpenUnarchiveWizard,
} from '../index';

// Odoo 20 source: odoo-old/addons/project/models/project_project_stage.py
//   write :40-57, action_unarchive :59-78, and project_project.py:695-704,
//   :735-742 for stage selection.
// Odoo cases: project/tests/test_project_stage_multicompany.py.

describe('selectProjectsByStage (project_project_stage.py:55-57)', () => {
  test('returns the projects of the stages', () => {
    expect(
      selectProjectsByStage(
        [
          { id: 1n, stageId: 10n },
          { id: 2n, stageId: 20n },
          { id: 3n, stageId: 10n },
        ],
        [10n],
      ),
    ).toEqual([1n, 3n]);
  });
});

describe('checkStageCompanyChange (project_project_stage.py:40-54)', () => {
  const projects = [
    { id: 1n, stageId: 10n, companyId: 2n },
    { id: 2n, stageId: 10n, companyId: null },
    { id: 3n, stageId: 20n, companyId: 3n },
  ];

  test('a project of another company blocks the change', () => {
    expect(checkStageCompanyChange({ stageIds: [10n], targetCompanyId: 1n, projects })).toEqual({
      projectId: 1n,
      projectCompanyId: 2n,
    });
  });

  test('a project without company does not block it (SQL != excludes NULL)', () => {
    expect(checkStageCompanyChange({ stageIds: [10n], targetCompanyId: 2n, projects })).toBeNull();
  });

  test('projects of other stages are ignored', () => {
    expect(checkStageCompanyChange({ stageIds: [10n], targetCompanyId: 3n, projects })).toEqual({
      projectId: 1n,
      projectCompanyId: 2n,
    });
  });

  test('no project in the stage passes', () => {
    expect(checkStageCompanyChange({ stageIds: [99n], targetCompanyId: 1n, projects })).toBeNull();
  });
});

describe('shouldOpenUnarchiveWizard (project_project_stage.py:59-78)', () => {
  test('an archived project in an unarchived stage opens the wizard', () => {
    expect(
      shouldOpenUnarchiveWizard({
        activeStageIds: [10n],
        archivedProjects: [{ id: 1n, stageId: 10n }],
      }),
    ).toBe(true);
  });

  test('an archived project in another stage does not', () => {
    expect(
      shouldOpenUnarchiveWizard({
        activeStageIds: [10n],
        archivedProjects: [{ id: 1n, stageId: 20n }],
      }),
    ).toBe(false);
  });

  test('no active stage never opens the wizard', () => {
    expect(
      shouldOpenUnarchiveWizard({
        activeStageIds: [],
        archivedProjects: [{ id: 1n, stageId: 10n }],
      }),
    ).toBe(false);
  });
});

describe('selectStageForCompany (project_project.py:695-704, :735-742)', () => {
  const stages = [
    { id: 1n, sequence: 1, companyId: 2n },
    { id: 2n, sequence: 2, companyId: null },
    { id: 3n, sequence: 3, companyId: 3n },
  ];

  test('the first stage of the company or without company wins', () => {
    // For company 3, the no-company stage at sequence 2 comes before stage 3.
    expect(selectStageForCompany(stages, 3n)).toBe(2n);
    expect(selectStageForCompany(stages, 2n)).toBe(1n);
  });

  test('a project without company gets the first stage without company', () => {
    expect(selectStageForCompany(stages, null)).toBe(2n);
  });

  test('no matching stage is null', () => {
    expect(selectStageForCompany([{ id: 1n, sequence: 1, companyId: 2n }], 3n)).toBeNull();
  });
});
