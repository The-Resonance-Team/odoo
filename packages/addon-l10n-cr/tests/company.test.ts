import { describe, expect, test } from 'bun:test';

import {
  CR_COUNTRY_CODE,
  CR_FISCAL_COUNTRY_XMLID,
  isCostaRicaCountryCode,
} from '@odoo/addon-l10n-cr';

describe('CR country helper (l10n_cr template data)', () => {
  test('the fiscal country is base.cr and its ISO code is CR', () => {
    expect(CR_COUNTRY_CODE).toBe('CR');
    expect(CR_FISCAL_COUNTRY_XMLID).toBe('base.cr');
    expect(CR_FISCAL_COUNTRY_XMLID).toBe('base.' + CR_COUNTRY_CODE.toLowerCase());
  });

  test('isCostaRicaCountryCode matches CR case-insensitively', () => {
    expect(isCostaRicaCountryCode('CR')).toBe(true);
    expect(isCostaRicaCountryCode('cr')).toBe(true);
    expect(isCostaRicaCountryCode('US')).toBe(false);
    expect(isCostaRicaCountryCode('')).toBe(false);
    expect(isCostaRicaCountryCode(null)).toBe(false);
    expect(isCostaRicaCountryCode(undefined)).toBe(false);
  });
});
