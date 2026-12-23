import { describe, expect, it } from 'bun:test';

import {
  beTakeoutFiscalPositionPlan,
  TAKEOUT_FISCAL_POSITION_NAME,
  TAKEOUT_TAX_NAME_SUFFIX,
} from '../index';
import type { BePosRefContext, BePosRefRecord } from '../index';

function refs(entries: Record<string, BePosRefRecord>): Map<string, BePosRefRecord> {
  return new Map(Object.entries(entries));
}

function baseRefs(): Record<string, BePosRefRecord> {
  return {
    'account.1_attn_VAT-OUT-21-L': { id: 21, name: '21%' },
    'account.1_attn_VAT-OUT-12-L': { id: 12, name: '12%' },
    'account.1_attn_VAT-OUT-06-L': { id: 6, name: '6%' },
    'pos_restaurant.pos_takeout_preset': { id: 101, name: 'Takeout' },
    'pos_restaurant.pos_delivery_preset': { id: 102, name: 'Delivery' },
  };
}

function context(
  entries: Record<string, BePosRefRecord> = baseRefs(),
  companyId = 1,
): BePosRefContext {
  return { companyId, rootCompanyId: 1, refs: refs(entries) };
}

describe('beTakeoutFiscalPositionPlan', () => {
  it('creates the fiscal position and the copied tax, then targets both presets', () => {
    expect(beTakeoutFiscalPositionPlan(context())).toEqual({
      fiscalPosition: {
        xmlid: 'account.1_pos_takeout_fp',
        name: TAKEOUT_FISCAL_POSITION_NAME,
        existingId: null,
      },
      taxCopy: {
        xmlid: 'account.1_pos_takeout_tax',
        name: `6%${TAKEOUT_TAX_NAME_SUFFIX}`,
        fiscalPositionXmlid: 'account.1_pos_takeout_fp',
        originalTaxIds: [12, 21],
      },
      presetIds: [101, 102],
    });
  });

  it('returns null unless all three taxes exist', () => {
    for (const xmlid of [
      'account.1_attn_VAT-OUT-21-L',
      'account.1_attn_VAT-OUT-12-L',
      'account.1_attn_VAT-OUT-06-L',
    ]) {
      const entries = baseRefs();
      delete entries[xmlid];
      expect(beTakeoutFiscalPositionPlan(context(entries))).toBeNull();
    }
  });

  it('reuses an existing fiscal position', () => {
    const entries = { ...baseRefs(), 'account.1_pos_takeout_fp': { id: 77, name: 'Take out' } };
    expect(beTakeoutFiscalPositionPlan(context(entries))?.fiscalPosition.existingId).toBe(77);
  });

  it('does not copy the tax when pos_takeout_tax exists', () => {
    const entries = { ...baseRefs(), 'account.1_pos_takeout_tax': { id: 88, name: '6% Take out' } };
    const plan = beTakeoutFiscalPositionPlan(context(entries));
    expect(plan?.taxCopy).toBeNull();
    expect(plan?.presetIds).toEqual([101, 102]);
  });

  it('keeps the preset write when both tax and fiscal position exist', () => {
    const entries = {
      ...baseRefs(),
      'account.1_pos_takeout_fp': { id: 77, name: 'Take out' },
      'account.1_pos_takeout_tax': { id: 88, name: '6% Take out' },
    };
    const plan = beTakeoutFiscalPositionPlan(context(entries));
    expect(plan?.fiscalPosition.existingId).toBe(77);
    expect(plan?.taxCopy).toBeNull();
    expect(plan?.presetIds).toEqual([101, 102]);
  });

  it('resolves the taxes from the root company when the company has none', () => {
    const ctx: BePosRefContext = { companyId: 2, rootCompanyId: 1, refs: refs(baseRefs()) };
    const plan = beTakeoutFiscalPositionPlan(ctx);
    expect(plan?.fiscalPosition.xmlid).toBe('account.2_pos_takeout_fp');
    expect(plan?.taxCopy?.xmlid).toBe('account.2_pos_takeout_tax');
    expect(plan?.taxCopy?.originalTaxIds).toEqual([12, 21]);
  });

  it('keeps the union order of the presets and deduplicates ids', () => {
    const entries = {
      ...baseRefs(),
      'pos_restaurant.pos_delivery_preset': { id: 101, name: 'Same record' },
    };
    expect(beTakeoutFiscalPositionPlan(context(entries))?.presetIds).toEqual([101]);
  });

  it('has no preset targets when both preset refs are missing', () => {
    const entries = baseRefs();
    delete entries['pos_restaurant.pos_takeout_preset'];
    delete entries['pos_restaurant.pos_delivery_preset'];
    expect(beTakeoutFiscalPositionPlan(context(entries))?.presetIds).toEqual([]);
  });

  it('keeps only the delivery preset when the takeout one is missing', () => {
    const entries = baseRefs();
    delete entries['pos_restaurant.pos_takeout_preset'];
    expect(beTakeoutFiscalPositionPlan(context(entries))?.presetIds).toEqual([102]);
  });

  it('orders the original taxes 12 before 21, like (tax_12 | tax_21)', () => {
    const entries = baseRefs();
    entries['account.1_attn_VAT-OUT-12-L'] = { id: 120, name: '12%' };
    entries['account.1_attn_VAT-OUT-21-L'] = { id: 210, name: '21%' };
    expect(beTakeoutFiscalPositionPlan(context(entries))?.taxCopy?.originalTaxIds).toEqual([
      120, 210,
    ]);
  });

  it('takes the copied tax name from the 6% tax in the current language', () => {
    const entries = baseRefs();
    entries['account.1_attn_VAT-OUT-06-L'] = { id: 6, name: '6% TVA' };
    expect(beTakeoutFiscalPositionPlan(context(entries))?.taxCopy?.name).toBe('6% TVA Take out');
  });
});
