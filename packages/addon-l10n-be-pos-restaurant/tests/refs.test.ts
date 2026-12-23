import { describe, expect, it } from 'bun:test';

import {
  BePosRestaurantError,
  chartTemplateRef,
  companyXmlid,
  isBelgianChartTemplate,
  recordRef,
  suffixedRefName,
} from '../index';
import type { BePosRefContext, BePosRefRecord } from '../index';

function refs(entries: Record<string, BePosRefRecord>): Map<string, BePosRefRecord> {
  return new Map(Object.entries(entries));
}

function context(overrides: Partial<BePosRefContext> = {}): BePosRefContext {
  return { companyId: 1, rootCompanyId: 1, refs: refs({}), ...overrides };
}

function errorCode(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof BePosRestaurantError) return error.code;
    throw error;
  }
  return undefined;
}

describe('companyXmlid', () => {
  it('prefixes a bare xmlid with the company id', () => {
    expect(companyXmlid('pos_takeout_fp', 7)).toBe('account.7_pos_takeout_fp');
  });

  it('returns a dotted xmlid unchanged', () => {
    expect(companyXmlid('pos_restaurant.pos_config_main_restaurant', 7)).toBe(
      'pos_restaurant.pos_config_main_restaurant',
    );
    expect(companyXmlid('account.9_tax', 7)).toBe('account.9_tax');
  });
});

describe('recordRef', () => {
  const map = refs({ 'pos_restaurant.pos_takeout_preset': { id: 4, name: 'Takeout' } });

  it('returns the record when the xmlid resolves', () => {
    expect(recordRef('pos_restaurant.pos_takeout_preset', map)).toEqual({
      id: 4,
      name: 'Takeout',
    });
  });

  it('returns null for a missing xmlid when tolerant', () => {
    expect(recordRef('missing.record', map, false)).toBeNull();
  });

  it("raises Odoo's ValueError message by default", () => {
    let message = '';
    try {
      recordRef('missing.record', map);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toBe('External ID not found in the system: missing.record');
    expect(errorCode(() => recordRef('missing.record', map))).toBe('record_not_found');
  });
});

describe('chartTemplateRef', () => {
  it('prefers the company-suffixed xmlid', () => {
    const ctx = context({
      companyId: 2,
      rootCompanyId: 1,
      refs: refs({
        'account.2_tax': { id: 22, name: 'own' },
        'account.1_tax': { id: 11, name: 'root' },
      }),
    });
    expect(chartTemplateRef('tax', ctx).id).toBe(22);
  });

  it('falls back to the root company xmlid', () => {
    const ctx = context({
      companyId: 2,
      rootCompanyId: 1,
      refs: refs({ 'account.1_tax': { id: 11, name: 'root' } }),
    });
    expect(chartTemplateRef('tax', ctx).id).toBe(11);
  });

  it('returns null when tolerant and neither exists', () => {
    expect(chartTemplateRef('tax', context(), false)).toBeNull();
  });

  it('raises when neither exists and not tolerant', () => {
    expect(errorCode(() => chartTemplateRef('tax', context()))).toBe('record_not_found');
  });

  it('looks a dotted xmlid up unchanged, twice', () => {
    const ctx = context({ companyId: 2, rootCompanyId: 1 });
    expect(chartTemplateRef('pos_restaurant.x', ctx, false)).toBeNull();
    const withRecord = context({
      companyId: 2,
      rootCompanyId: 1,
      refs: refs({ 'pos_restaurant.x': { id: 5, name: 'x' } }),
    });
    expect(chartTemplateRef('pos_restaurant.x', withRecord).id).toBe(5);
  });
});

describe('isBelgianChartTemplate', () => {
  it('accepts the be prefix only, case-sensitively', () => {
    expect(isBelgianChartTemplate('be')).toBe(true);
    expect(isBelgianChartTemplate('be_comp')).toBe(true);
    expect(isBelgianChartTemplate('BE')).toBe(false);
    expect(isBelgianChartTemplate('vn')).toBe(false);
    expect(isBelgianChartTemplate('')).toBe(false);
    expect(isBelgianChartTemplate(null)).toBe(false);
    expect(isBelgianChartTemplate(undefined)).toBe(false);
  });
});

describe('suffixedRefName', () => {
  const ref = 'pos_restaurant.pos_config_main_restaurant';

  it('keeps the plain name for the main company', () => {
    expect(suffixedRefName(ref, 1, 1)).toBe(ref);
  });

  it('suffixes another company id', () => {
    expect(suffixedRefName(ref, 3, 1)).toBe(`${ref}_3`);
  });

  it('suffixes when the main company does not exist', () => {
    expect(suffixedRefName(ref, 1, null)).toBe(`${ref}_1`);
  });
});
