import { describe, expect, test } from 'bun:test';

import {
  computeRecycleRecordCompanyId,
  computeRecycleRecordName,
  getRecycleRecordCompanyId,
  groupRecordIdsByModel,
  planRecycleValidation,
} from '../index';

// Odoo 20 source: data_recycle_record.py:23-84.

const server = { model: 'fetchmail.server', id: 1, displayName: 'Old Server' };

describe('groupRecordIdsByModel (data_recycle_record.py:50-64)', () => {
  test('groups ids per model in input order and skips empty models', () => {
    const grouped = groupRecordIdsByModel([
      { resModelName: 'fetchmail.server', resId: 1 },
      { resModelName: null, resId: 2 },
      { resModelName: 'fetchmail.server', resId: 1 },
      { resModelName: 'res.partner', resId: 3 },
    ]);
    expect([...grouped]).toEqual([
      ['fetchmail.server', [1, 1]],
      ['res.partner', [3]],
    ]);
  });
});

describe('computeRecycleRecordName (data_recycle_record.py:30-38)', () => {
  test('uses the original display name', () => {
    expect(computeRecycleRecordName({ resModelName: 'fetchmail.server', resId: 1 }, [server])).toBe(
      'Old Server',
    );
  });

  test('falls back for an empty display name', () => {
    // test_recycle_flow's '**Record Deleted**' is the missing-original branch.
    expect(
      computeRecycleRecordName({ resModelName: 'fetchmail.server', resId: 1 }, [
        { ...server, displayName: '' },
      ]),
    ).toBe('Undefined Name');
  });

  test('marks a deleted original', () => {
    expect(computeRecycleRecordName({ resModelName: 'fetchmail.server', resId: 1 }, [])).toBe(
      '**Record Deleted**',
    );
    expect(computeRecycleRecordName({ resModelName: 'fetchmail.server', resId: 2 }, [server])).toBe(
      '**Record Deleted**',
    );
  });
});

describe('company computes (data_recycle_record.py:23-48)', () => {
  test('_get_company_id reads the company only when the model has the field', () => {
    expect(getRecycleRecordCompanyId({ hasCompanyField: true, companyId: 3 })).toBe(3);
    expect(getRecycleRecordCompanyId({ hasCompanyField: true, companyId: null })).toBeNull();
    expect(getRecycleRecordCompanyId({ hasCompanyField: false, companyId: 3 })).toBeNull();
  });

  test('_compute_company_id uses the original company, else an empty company', () => {
    expect(
      computeRecycleRecordCompanyId({ resModelName: 'fetchmail.server', resId: 1 }, [
        { ...server, hasCompanyField: true, companyId: 2 },
      ]),
    ).toBe(2);
    expect(
      computeRecycleRecordCompanyId({ resModelName: 'fetchmail.server', resId: 1 }, [server]),
    ).toBeNull();
    expect(
      computeRecycleRecordCompanyId({ resModelName: 'fetchmail.server', resId: 9 }, [server]),
    ).toBeNull();
  });
});

describe('planRecycleValidation (data_recycle_record.py:66-84)', () => {
  const originals = [
    { model: 'fetchmail.server', id: 1 },
    { model: 'fetchmail.server', id: 2 },
    { model: 'res.partner', id: 3 },
  ];

  test('groups originals by model for archive and unlink', () => {
    // test_recycle_archive and test_recycle_unlink, at the pure level.
    const plan = planRecycleValidation(
      [
        { resModelName: 'fetchmail.server', resId: 1, recycleAction: 'archive' },
        { resModelName: 'fetchmail.server', resId: 2, recycleAction: 'unlink' },
        { resModelName: 'res.partner', resId: 3, recycleAction: 'archive' },
      ],
      originals,
    );
    expect([...plan.archive]).toEqual([
      ['fetchmail.server', [1]],
      ['res.partner', [3]],
    ]);
    expect([...plan.unlink]).toEqual([['fetchmail.server', [2]]]);
    expect(plan.doneCount).toBe(3);
  });

  test('consumes suggestions whose original is gone', () => {
    const plan = planRecycleValidation(
      [
        { resModelName: 'fetchmail.server', resId: 9, recycleAction: 'archive' },
        { resModelName: 'fetchmail.server', resId: 1, recycleAction: 'archive' },
      ],
      [server],
    );
    expect([...plan.archive]).toEqual([['fetchmail.server', [1]]]);
    expect(plan.doneCount).toBe(2);
  });

  test('ignores another action and keeps duplicate ids', () => {
    const plan = planRecycleValidation(
      [
        { resModelName: 'fetchmail.server', resId: 1, recycleAction: 'archive' },
        { resModelName: 'fetchmail.server', resId: 1, recycleAction: 'archive' },
        { resModelName: 'fetchmail.server', resId: 1, recycleAction: 'other' },
      ],
      [server],
    );
    expect([...plan.archive]).toEqual([['fetchmail.server', [1, 1]]]);
    expect(plan.unlink.size).toBe(0);
  });
});
