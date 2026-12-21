import { describe, expect, test } from 'bun:test';

import { EG_ETA_CODES, EG_TAXES, egEtaCodeLabel, isEgEtaCode } from '@odoo/addon-l10n-eg';

describe('ETA tax codes (l10n_eg account_tax.py:8-67)', () => {
  test('pins the 56 selection values in declaration order', () => {
    expect(EG_ETA_CODES).toHaveLength(56);
    expect(new Set(EG_ETA_CODES.map((entry) => entry.code)).size).toBe(56);
    expect(EG_ETA_CODES.slice(0, 4).map((entry) => entry.code)).toEqual([
      't1_v001',
      't1_v002',
      't1_v003',
      't1_v004',
    ]);
    expect(EG_ETA_CODES.at(-1)).toEqual({
      code: 't20_of04',
      label: 'T20 - OF04 - Other fees (amount)',
    });
    expect(EG_ETA_CODES.map((entry) => entry.code.split('_')[0])).toEqual([
      ...Array(10).fill('t1'),
      't2',
      't3',
      ...Array(16).fill('t4'),
      't5',
      't6',
      ...Array(2).fill('t7'),
      ...Array(2).fill('t8'),
      ...Array(2).fill('t9'),
      ...Array(2).fill('t10'),
      ...Array(2).fill('t11'),
      ...Array(2).fill('t12'),
      't13',
      't14',
      ...Array(2).fill('t15'),
      ...Array(2).fill('t16'),
      ...Array(2).fill('t17'),
      ...Array(2).fill('t18'),
      ...Array(2).fill('t19'),
      ...Array(2).fill('t20'),
    ]);
  });

  test('keeps the exact English labels', () => {
    expect(egEtaCodeLabel('t1_v001')).toBe('T1 - V001 - Export');
    expect(egEtaCodeLabel('t4_w005')).toBe(
      'T4 - W005 - Sums paid by the cooperative societies for car transportation to their members',
    );
    expect(egEtaCodeLabel('t4_w007')).toBe(
      'T4 - W007 - Discounts & grants & additional exceptional incentives (smoke, cement companies)',
    );
    expect(egEtaCodeLabel('t20_of04')).toBe('T20 - OF04 - Other fees (amount)');
  });

  test('an empty or unknown code has no label and is not a code', () => {
    expect(egEtaCodeLabel('')).toBeNull();
    expect(egEtaCodeLabel(null)).toBeNull();
    expect(egEtaCodeLabel(undefined)).toBeNull();
    expect(egEtaCodeLabel('t99_xxx')).toBeNull();
    expect(isEgEtaCode('t1_v009')).toBe(true);
    expect(isEgEtaCode('t99_xxx')).toBe(false);
    expect(isEgEtaCode('')).toBe(false);
  });

  test('the tax bundle only stores declared codes', () => {
    const coded = EG_TAXES.filter((tax) => tax.etaCode !== null).map((tax) => [
      tax.xmlid,
      tax.etaCode,
    ]);
    expect(coded).toEqual([
      ['eg_standard_sale_14', 't1_v009'],
      ['eg_zero_sale_0', 't1_v004'],
      ['eg_exempt_sale', 't1_v003'],
    ]);
    for (const [, code] of coded) expect(isEgEtaCode(code as string)).toBe(true);
  });
});
