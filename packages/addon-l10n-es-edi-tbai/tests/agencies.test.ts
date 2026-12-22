import { describe, expect, test } from 'bun:test';
import { getKey, URLS_ARABA, URLS_GIPUZKOA } from '@odoo/addon-l10n-es-edi-tbai';

// Values transcribed from odoo-old/addons/l10n_es_edi_tbai/models/l10n_es_edi_tbai_agencies.py.
describe('getKey (l10n_es_edi_tbai_agencies.py:7-25)', () => {
  test('a trailing underscore picks the test or production URL', () => {
    expect(getKey('gipuzkoa', 'post_url_', true)).toBe(URLS_GIPUZKOA.post_url_test);
    expect(getKey('gipuzkoa', 'post_url_', false)).toBe(URLS_GIPUZKOA.post_url_prod);
    expect(getKey('araba', 'cancel_url_', true)).toBe(URLS_ARABA.cancel_url_test);
    expect(getKey('araba', 'qr_url_', false)).toBe(URLS_ARABA.qr_url_prod);
  });

  test('keys without an underscore ignore the environment', () => {
    expect(getKey('araba', 'sigpolicy_url', true)).toBe(
      'https://ticketbai.araba.eus/tbai/sinadura/',
    );
    expect(getKey('araba', 'sigpolicy_url', false)).toBe(
      'https://ticketbai.araba.eus/tbai/sinadura/',
    );
    expect(getKey('bizkaia', 'sigpolicy_digest')).toBe(
      'Quzn98x3PMbSHwbUzaj5f5KOpiH0u8bvmwbbbNkO9Es=',
    );
  });

  test('the XSD URLs: one string for Araba/Gipuzkoa, post/cancel for Bizkaia', () => {
    expect(getKey('araba', 'xsd_url')).toBe(URLS_ARABA.xsd_url);
    expect(getKey('bizkaia', 'xsd_url')).toEqual({
      post: 'https://www.batuz.eus/fitxategiak/batuz/ticketbai/ticketBaiV1-2-1.xsd',
      cancel: 'https://www.batuz.eus/fitxategiak/batuz/ticketbai/Anula_ticketBaiV1-2-1.xsd',
    });
    expect(getKey('gipuzkoa', 'xsd_name')).toEqual({
      post: 'ticketBaiV1-2-1.xsd',
      cancel: 'Anula_ticketBaiV1-2-1.xsd',
    });
  });

  test('an unknown agency or key raises', () => {
    expect(() => getKey('madrid' as never, 'sigpolicy_url')).toThrow();
    expect(() => getKey('araba', 'missing' as never)).toThrow();
  });
});
