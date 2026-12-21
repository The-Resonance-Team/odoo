import { describe, expect, test } from 'bun:test';

import { TR_FISCAL_POSITIONS, trFiscalPositionTaxMap } from '../index';

describe('l10n_tr fiscal position tax map (_compute_tax_map)', () => {
  const taxMap = trFiscalPositionTaxMap();

  test('every fiscal position has an entry, in bundle order', () => {
    expect([...taxMap.keys()]).toEqual(TR_FISCAL_POSITIONS.map((position) => position.xmlid));
    expect(taxMap.size).toBe(8);
  });

  test('withholding positions replace the matching domestic sale and purchase tax', () => {
    expect([...taxMap.get('tr_fp_wh_2_10')!.entries()]).toEqual([
      ['tr_s_20', ['tr_s_wh_20_2_10']],
      ['tr_p_20', ['tr_p_vat_wh_20_2_10']],
    ]);
    expect([...taxMap.get('tr_fp_wh_10_10')!.entries()]).toEqual([
      ['tr_s_20', ['tr_s_wh_20_10_10']],
      ['tr_p_20', ['tr_p_vat_wh_20_10_10']],
    ]);
  });

  test('the domestic position maps nothing', () => {
    expect(taxMap.get('tr_fp_domestic')!.size).toBe(0);
  });

  test('every source and destination is a bundled tax', () => {
    for (const position of taxMap.values()) {
      for (const [source, destinations] of position) {
        expect(source.startsWith('tr_')).toBe(true);
        expect(destinations.length).toBeGreaterThan(0);
      }
    }
  });
});
