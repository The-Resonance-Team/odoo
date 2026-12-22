import { describe, expect, test } from 'bun:test';
import { getHeaderValues, TBAI_EXTRA_CODES_SALE, TBAI_VERSION } from '@odoo/addon-l10n-es-edi-tbai';

describe('TicketBAI constants (const.py:4, l10n_es_edi_tbai_document.py:340,387-392)', () => {
  test('the TicketBAI version is 1.2', () => {
    expect(TBAI_VERSION).toBe(1.2);
  });

  test('the five TicketBAI-only sale regime codes', () => {
    expect(TBAI_EXTRA_CODES_SALE).toEqual(['19', '51', '52', '53', '54']);
  });

  test('the header values carry the TicketBAI and Odoo versions', () => {
    expect(getHeaderValues('20.0')).toEqual({ tbaiVersion: 1.2, odooVersion: '20.0' });
  });
});
