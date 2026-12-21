import { describe, expect, test } from 'bun:test';

import {
  AE_DEFAULT_EMIRATE,
  AE_EMIRATES,
  AE_FISCAL_POSITIONS,
  AE_TAXES,
  aeEmirate,
} from '@odoo/addon-l10n-ae';

describe('aeEmirate (l10n_ae template_ae.py:17-25 and :73-81)', () => {
  test('lists the seven emirates once each, Dubai as the fallback', () => {
    expect(AE_EMIRATES.map((e) => e.stateCode)).toEqual(['AZ', 'AJ', 'DU', 'FU', 'RK', 'SH', 'UQ']);
    expect(new Set(AE_EMIRATES.map((e) => e.stateXmlid)).size).toBe(7);
    expect(AE_DEFAULT_EMIRATE.stateCode).toBe('DU');
    expect(AE_DEFAULT_EMIRATE.saleTaxXmlid).toBe('uae_sale_tax_5_dubai');
  });

  test('each state code selects its own emirate', () => {
    for (const emirate of AE_EMIRATES) {
      expect(aeEmirate(emirate.stateCode)).toBe(emirate);
    }
  });

  test('an unset or unknown state code selects Dubai', () => {
    expect(aeEmirate(null)).toBe(AE_DEFAULT_EMIRATE);
    expect(aeEmirate(undefined)).toBe(AE_DEFAULT_EMIRATE);
    expect(aeEmirate('')).toBe(AE_DEFAULT_EMIRATE);
    expect(aeEmirate('XX')).toBe(AE_DEFAULT_EMIRATE);
  });

  test('each emirate names its fiscal position and default sale tax', () => {
    const positions = new Map(AE_FISCAL_POSITIONS.map((p) => [p.xmlid, p]));
    const taxes = new Map(AE_TAXES.map((t) => [t.xmlid, t]));
    for (const emirate of AE_EMIRATES) {
      const position = positions.get(emirate.fiscalPositionXmlid);
      expect(position).toBeDefined();
      expect(position?.stateXmlids).toEqual([emirate.stateXmlid]);
      const tax = taxes.get(emirate.saleTaxXmlid);
      expect(tax?.typeTaxUse).toBe('sale');
      expect(tax?.fiscalPositionXmlids).toContain(emirate.fiscalPositionXmlid);
    }
  });
});
