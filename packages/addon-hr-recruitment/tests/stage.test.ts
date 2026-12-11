import { describe, expect, test } from 'bun:test';
import {
  compareStageSequence,
  computeIsWarningVisible,
  getStageDefaultContext,
  STAGE_DEFAULT_ROTTING_THRESHOLD_DAYS,
  STAGE_DEFAULT_SEQUENCE,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_recruitment/models/hr_recruitment_stage.py.
//   _order :10, sequence/rotting defaults :13-14, :27-28,
//   default_get :35-41, _compute_is_warning_visible :43-51.

describe('getStageDefaultContext (default_get, :35-41)', () => {
  test('a default job context is dropped for the stage form', () => {
    expect(getStageDefaultContext({ defaultJobId: 7n })).toEqual({});
  });

  test('the mono context keeps the default job', () => {
    expect(getStageDefaultContext({ defaultJobId: 7n, stageMono: true })).toEqual({
      defaultJobId: 7n,
      stageMono: true,
    });
  });

  test('without a default job the context is unchanged', () => {
    expect(getStageDefaultContext({ stageMono: true })).toEqual({ stageMono: true });
    expect(getStageDefaultContext({})).toEqual({});
  });
});

describe('computeIsWarningVisible (_compute_is_warning_visible, :43-51)', () => {
  test('a hired stage that stops being hired with applicants warns', () => {
    expect(
      computeIsWarningVisible({ originHiredStage: true, hiredStage: false, applicantCount: 3 }),
    ).toBe(true);
  });

  test('no applicant on the stage means no warning', () => {
    expect(
      computeIsWarningVisible({ originHiredStage: true, hiredStage: false, applicantCount: 0 }),
    ).toBe(false);
  });

  test('a stage that stays hired does not warn', () => {
    expect(
      computeIsWarningVisible({ originHiredStage: true, hiredStage: true, applicantCount: 3 }),
    ).toBe(false);
  });

  test('a stage that was not hired does not warn', () => {
    expect(
      computeIsWarningVisible({ originHiredStage: false, hiredStage: false, applicantCount: 3 }),
    ).toBe(false);
  });
});

describe('compareStageSequence (_order = sequence, :10)', () => {
  test('stages sort by sequence ascending', () => {
    const stages = [{ sequence: 30 }, { sequence: 10 }, { sequence: 20 }];
    expect(stages.sort(compareStageSequence).map((stage) => stage.sequence)).toEqual([10, 20, 30]);
  });

  test('the default stage data orders New to Contract Signed (hr_recruitment_data.xml:48-74)', () => {
    const stages = [
      { sequence: 5, name: 'Contract Signed' },
      { sequence: 0, name: 'New' },
      { sequence: 4, name: 'Contract Proposal' },
      { sequence: 1, name: 'Qualification' },
      { sequence: 3, name: 'Second Interview' },
      { sequence: 2, name: 'First Interview' },
    ];
    expect(stages.sort(compareStageSequence).map((stage) => stage.name)).toEqual([
      'New',
      'Qualification',
      'First Interview',
      'Second Interview',
      'Contract Proposal',
      'Contract Signed',
    ]);
  });

  test('a NULL sequence sorts last like PostgreSQL ASC', () => {
    const stages = [{ sequence: null }, { sequence: 10 }, { sequence: 1 }];
    expect(stages.sort(compareStageSequence).map((stage) => stage.sequence)).toEqual([1, 10, null]);
  });

  test('equal sequences keep their order', () => {
    const stages = [
      { sequence: 10, name: 'first' },
      { sequence: 10, name: 'second' },
    ];
    expect(stages.sort(compareStageSequence).map((stage) => stage.name)).toEqual([
      'first',
      'second',
    ]);
  });
});

describe('stage defaults', () => {
  test('sequence defaults to 10 and rotting is disabled by default', () => {
    expect(STAGE_DEFAULT_SEQUENCE).toBe(10);
    expect(STAGE_DEFAULT_ROTTING_THRESHOLD_DAYS).toBe(0);
  });
});
