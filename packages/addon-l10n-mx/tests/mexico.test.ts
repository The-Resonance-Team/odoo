import { describe, expect, test } from 'bun:test';

import {
  MX_CHART_TEMPLATE_CODE,
  MX_COUNTRY_CODE,
  MX_COUNTRY_XMLID,
  MX_RFC_PLACEHOLDER,
  isMexicoCountryCode,
} from '@odoo/addon-l10n-mx';

describe('MX country helpers', () => {
  test('pins the country and chart constants', () => {
    expect(MX_COUNTRY_CODE).toBe('MX');
    expect(MX_COUNTRY_XMLID).toBe('base.mx');
    expect(MX_CHART_TEMPLATE_CODE).toBe('mx');
    // odoo/tools/partner_identifiers.py TIN_METADATA['MX_RFC'] placeholder.
    expect(MX_RFC_PLACEHOLDER).toBe('GODE561231GR8');
  });

  test('isMexicoCountryCode matches only the ISO code', () => {
    expect(isMexicoCountryCode('MX')).toBe(true);
    expect(isMexicoCountryCode('mx')).toBe(false);
    expect(isMexicoCountryCode('US')).toBe(false);
    expect(isMexicoCountryCode(null)).toBe(false);
    expect(isMexicoCountryCode(undefined)).toBe(false);
  });
});
