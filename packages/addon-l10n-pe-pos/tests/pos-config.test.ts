import { describe, expect, test } from 'bun:test';

import { applyConsumidorFinalToPosDataRead, limitedPartnersLoading } from '@odoo/addon-l10n-pe-pos';

// Odoo 20 source: l10n_pe_pos/models/pos_config.py:7-18.
describe('pos.config (pos_config.py)', () => {
  test('get_limited_partners_loading appends the final consumer as a one-tuple', () => {
    expect(limitedPartnersLoading([], 5)).toEqual([[5]]);
    expect(limitedPartnersLoading([[1], [2]], 5)).toEqual([[1], [2], [5]]);
    expect(limitedPartnersLoading([[5]], 5)).toEqual([[5]]);
  });

  test('a longer entry containing the id is not the same tuple', () => {
    expect(limitedPartnersLoading([[5, 9]], 5)).toEqual([[5, 9], [5]]);
  });

  test('get_limited_partners_loading leaves its input untouched', () => {
    const input: number[][] = [[1]];
    const result = limitedPartnersLoading(input, 5);
    expect(input).toEqual([[1]]);
    expect(result).not.toBe(input);
  });

  test('_load_pos_data_read tags the first record for a Peruvian company', () => {
    const records = [{ id: 10, name: 'shop' }, { id: 11 }];
    const result = applyConsumidorFinalToPosDataRead(records, 'PE', 5);
    expect(result).toEqual([{ id: 10, name: 'shop', _consumidor_final_anonimo_id: 5 }, { id: 11 }]);
    // Odoo mutates the first record; the port leaves the input untouched.
    expect(records[0]).toEqual({ id: 10, name: 'shop' });
  });

  test('_load_pos_data_read is unchanged for another country or no records', () => {
    const records = [{ id: 10 }];
    expect(applyConsumidorFinalToPosDataRead(records, 'CL', 5)).toBe(records);
    expect(applyConsumidorFinalToPosDataRead([], 'PE', 5)).toEqual([]);
  });
});
