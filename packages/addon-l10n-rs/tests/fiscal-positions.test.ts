import { describe, expect, test } from 'bun:test';

import {
  rsFiscalPosition,
  rsFiscalPositionAccountMap,
  rsTaxXmlidsForFiscalPosition,
} from '@odoo/addon-l10n-rs';

describe('RS fiscal positions (account.fiscal.position-rs.csv)', () => {
  test('the foreign position remaps rs_604 to rs_605 and the domestic one maps nothing', () => {
    expect(rsFiscalPositionAccountMap('fiscal_position_template_foreign', 'rs_604')).toBe('rs_605');
    expect(rsFiscalPositionAccountMap('fiscal_position_template_foreign', 'rs_204')).toBeNull();
    expect(rsFiscalPositionAccountMap('fiscal_position_template_domestic', 'rs_604')).toBeNull();
  });

  test('unknown positions and accounts return null', () => {
    expect(rsFiscalPosition('nope')).toBeNull();
    expect(rsFiscalPositionAccountMap('nope', 'rs_604')).toBeNull();
  });

  test('lists the taxes linked to each position through fiscal_position_ids', () => {
    const domestic = rsTaxXmlidsForFiscalPosition('fiscal_position_template_domestic');
    expect(domestic).toHaveLength(8);
    expect(domestic).toContain('rs_sale_vat_20');
    expect(domestic).toContain('rs_purchase_farmer_non_deductible_vat_8');
    const foreign = rsTaxXmlidsForFiscalPosition('fiscal_position_template_foreign');
    expect(foreign).toEqual([
      'rs_sale_vat_0',
      'rs_purchase_vat_0',
      'rs_purchase_import_vat_0',
      'rs_purchase_import_vat_20',
      'rs_purchase_import_vat_10',
    ]);
    expect(rsTaxXmlidsForFiscalPosition('nope')).toEqual([]);
  });
});
