import { describe, expect, test } from 'bun:test';

import {
  pstLabel,
  showPstCompanyField,
  showPstInExternalLayout,
  showPstOnInvoice,
  showPstPartnerField,
} from '@odoo/addon-l10n-ca';

describe('PST/QST display decisions (l10n_ca views)', () => {
  test('the label is QST when the identifier contains TQ', () => {
    expect(pstLabel('TQ 1234-5678')).toBe('QST');
    expect(pstLabel('tq12345678')).toBe('QST');
    expect(pstLabel('1234-5678')).toBe('PST');
    expect(pstLabel('')).toBeNull();
    expect(pstLabel(null)).toBeNull();
    expect(pstLabel(undefined)).toBeNull();
  });

  test('the invoice shows any customer PST number', () => {
    expect(showPstOnInvoice('1234-5678')).toBe(true);
    expect(showPstOnInvoice('')).toBe(false);
    expect(showPstOnInvoice(null)).toBe(false);
  });

  test('the company external layout requires CA and a number', () => {
    expect(showPstInExternalLayout('CA', 'TQ 1234')).toBe(true);
    expect(showPstInExternalLayout('CA', '')).toBe(false);
    expect(showPstInExternalLayout('US', 'TQ 1234')).toBe(false);
    expect(showPstInExternalLayout(null, 'TQ 1234')).toBe(false);
  });

  test('the partner field needs CA among the fiscal country codes', () => {
    expect(showPstPartnerField(['CA'])).toBe(true);
    expect(showPstPartnerField(['CA', 'US'])).toBe(true);
    expect(showPstPartnerField(['US'])).toBe(false);
    expect(showPstPartnerField([])).toBe(false);
  });

  test('the company and settings fields need the company country CA', () => {
    expect(showPstCompanyField('CA')).toBe(true);
    expect(showPstCompanyField('US')).toBe(false);
    expect(showPstCompanyField(null)).toBe(false);
  });
});
