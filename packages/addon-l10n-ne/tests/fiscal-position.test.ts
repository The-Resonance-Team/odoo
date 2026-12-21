import { describe, expect, test } from 'bun:test';

import { NE_FISCAL_POSITIONS, neFiscalPositionForCountry } from '@odoo/addon-l10n-ne';

describe('NE fiscal position selection', () => {
  test('Niger uses the National position', () => {
    expect(neFiscalPositionForCountry('NE')?.xmlid).toBe('fiscal_position_template_1');
    expect(neFiscalPositionForCountry('ne')?.xmlid).toBe('fiscal_position_template_1');
  });

  test('any other known country uses International', () => {
    for (const code of ['CI', 'FR', 'US', 'BJ']) {
      expect(neFiscalPositionForCountry(code)?.xmlid).toBe('fiscal_position_template_2');
    }
  });

  test('no partner country means no position', () => {
    expect(neFiscalPositionForCountry(null)).toBeNull();
    expect(neFiscalPositionForCountry('')).toBeNull();
  });

  test('only the auto-applied NE positions can be returned', () => {
    for (const code of ['NE', 'FR']) {
      const position = neFiscalPositionForCountry(code);
      if (!position) throw new Error(`no position for ${code}`);
      expect(position.autoApply).toBe(true);
      expect(position.vatRequired).toBe(false);
      expect(NE_FISCAL_POSITIONS).toContain(position);
    }
  });
});
