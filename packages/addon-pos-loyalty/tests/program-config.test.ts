import { describe, expect, test } from 'bun:test';

import {
  computePosConfigIds,
  computeTotalOrderCount,
  filterProgramIds,
  getPosOrderCount,
  getPosReportPrintId,
  getPosSessionModels,
  getProgramLoadDomain,
  getProgramPoints,
  getUnrelevantProgramIds,
  mergeLocalProgramIds,
  planPosReportPrintInverse,
} from '../index';
import type { ProgramConfigRef } from '../index';

// Odoo 20 source: addons/pos_loyalty/models/loyalty_program.py,
// pos_config.py and pos_session.py. Expected values from
// tests/test_load_data.py, tests/test_loyalty_history.py and the source.

function program(overrides: Partial<ProgramConfigRef> = {}): ProgramConfigRef {
  return {
    id: 1n,
    posOk: true,
    posConfigIds: [],
    dateFrom: null,
    dateTo: null,
    pricelistIds: [],
    currencyId: 1n,
    limitUsage: false,
    totalOrderCount: 0,
    maxUsage: 0,
    ...overrides,
  };
}

const config = {
  id: 10n,
  currencyId: 1n,
  availablePricelistIds: [5n],
  today: '2026-12-20',
  checkUsage: true,
};

describe('_get_program_ids (pos_config.py:11-26)', () => {
  test('a program applies to unset configs and pricelists, or matching ones', () => {
    expect(filterProgramIds([program()], config)).toEqual([1n]);
    expect(filterProgramIds([program({ posConfigIds: [10n] })], config)).toEqual([1n]);
    expect(filterProgramIds([program({ posConfigIds: [11n] })], config)).toEqual([]);
    expect(filterProgramIds([program({ pricelistIds: [5n] })], config)).toEqual([1n]);
    expect(filterProgramIds([program({ pricelistIds: [6n] })], config)).toEqual([]);
  });

  test('a different currency is not loaded, as test_programs_loaded asserts', () => {
    expect(filterProgramIds([program({ currencyId: 2n })], config)).toEqual([]);
  });

  test('an unpublished program is not loaded', () => {
    expect(filterProgramIds([program({ posOk: false })], config)).toEqual([]);
  });

  test('the date window is inclusive', () => {
    expect(
      filterProgramIds([program({ dateFrom: config.today, dateTo: config.today })], config),
    ).toEqual([1n]);
    expect(filterProgramIds([program({ dateFrom: '2026-12-21' })], config)).toEqual([]);
    expect(filterProgramIds([program({ dateTo: '2026-12-19' })], config)).toEqual([]);
  });

  test('the usage limit only applies when checked', () => {
    const limited = program({ limitUsage: true, totalOrderCount: 5, maxUsage: 5 });
    expect(filterProgramIds([limited], config)).toEqual([]);
    expect(filterProgramIds([limited], { ...config, checkUsage: false })).toEqual([1n]);
    expect(
      filterProgramIds([program({ limitUsage: true, totalOrderCount: 4, maxUsage: 5 })], config),
    ).toEqual([1n]);
  });
});

describe('program computes (loyalty_program.py:46-123)', () => {
  test('an unpublished program loses its configs', () => {
    expect(computePosConfigIds({ posOk: false, currentIds: [1n, 2n] })).toEqual([]);
    expect(computePosConfigIds({ posOk: true, currentIds: [1n, 2n] })).toEqual([1n, 2n]);
  });

  test('the load domain is the config programs', () => {
    expect(getProgramLoadDomain([1n, 2n])).toEqual([['id', 'in', [1n, 2n]]]);
  });

  test('the report print id is the first communication plan report', () => {
    expect(getPosReportPrintId([null, 3n, 4n])).toBe(3n);
    expect(getPosReportPrintId([])).toBeNull();
  });

  test('the report inverse only runs for gift cards and eWallets', () => {
    const base = {
      programId: 1n,
      programType: 'gift_card',
      posReportPrintId: 3n,
      mailTemplateId: 2n,
      communicationPlanCount: 0,
      mailTemplateLabel: 'Mail Template',
      posReportPrintLabel: 'Print Report',
    };
    expect(planPosReportPrintInverse({ ...base, programType: 'promotion' })).toBeNull();
    expect(planPosReportPrintInverse({ ...base, posReportPrintId: null })).toBeNull();
    expect(planPosReportPrintInverse({ ...base, mailTemplateId: null })).toEqual({
      kind: 'error',
      message: "You must set 'Mail Template' before setting 'Print Report'.",
    });
    expect(planPosReportPrintInverse(base)).toEqual({
      kind: 'create',
      values: { program_id: 1n, trigger: 'create', mail_template_id: 2n, pos_report_print_id: 3n },
    });
    expect(planPosReportPrintInverse({ ...base, communicationPlanCount: 2 })).toEqual({
      kind: 'write',
      values: { trigger: 'create', pos_report_print_id: 3n },
    });
  });

  test('the POS order count defaults to zero and adds to the total', () => {
    const rows = [
      { id: 1n, sum: 3 },
      { id: 2n, sum: null },
    ];
    expect(getPosOrderCount(rows, 1n)).toBe(3);
    expect(getPosOrderCount(rows, 2n)).toBe(0);
    expect(getPosOrderCount(rows, 9n)).toBe(0);
    expect(computeTotalOrderCount(10, 3)).toBe(13);
  });

  test('coupons earn no program points, other programs sum their rules', () => {
    expect(getProgramPoints({ programType: 'coupons', rulePoints: [5] })).toBe(0);
    expect(getProgramPoints({ programType: 'loyalty', rulePoints: [5, 2.5] })).toBe(7.5);
  });

  test('cached programs outside the config are unrelevant', () => {
    expect(getUnrelevantProgramIds([1n, 2n, 3n], [1n, 3n])).toEqual([2n]);
  });
});

describe('pos.session data (pos_session.py:10-22)', () => {
  test('the POS models include the loyalty ones', () => {
    expect(getPosSessionModels(['pos.config'])).toEqual([
      'pos.config',
      'loyalty.program',
      'loyalty.rule',
      'loyalty.reward',
      'loyalty.card',
    ]);
  });

  test('local data keeps existing ids and adds cached programs no longer valid', () => {
    expect(
      mergeLocalProgramIds({
        existingIds: [1n],
        cachedExistingIds: [1n, 2n, 3n],
        validIds: [1n, 2n],
      }),
    ).toEqual([1n, 3n]);
    expect(
      mergeLocalProgramIds({ existingIds: [], cachedExistingIds: [], validIds: [1n] }),
    ).toEqual([]);
  });
});
