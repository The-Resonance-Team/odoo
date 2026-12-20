import { describe, expect, test } from 'bun:test';

import { KMD_INF_CODES, eeKmdInfTaxes, isKmdInfCode, kmdInfCodeLabel } from '@odoo/addon-l10n-ee';

describe('KMD INF codes (account_tax.py:7-17)', () => {
  test('the four selection options and labels are verbatim', () => {
    expect(KMD_INF_CODES).toEqual([
      { code: '1', label: 'Sale KMS §41/42' },
      { code: '2', label: 'Sale KMS §41^1' },
      { code: '11', label: 'Purchase KMS §29(4)/30/32' },
      { code: '12', label: 'Purchase KMS §41^1' },
    ]);
  });

  test('the type guard accepts only the selection values', () => {
    for (const code of ['1', '2', '11', '12']) expect(isKmdInfCode(code)).toBe(true);
    for (const code of ['', '0', '3', '21', 'x']) expect(isKmdInfCode(code)).toBe(false);
  });

  test('labels come from the selection', () => {
    expect(kmdInfCodeLabel('2')).toBe('Sale KMS §41^1');
    expect(kmdInfCodeLabel('12')).toBe('Purchase KMS §41^1');
  });

  test('the bundle uses codes 2, 11 and 12 but never 1', () => {
    expect(eeKmdInfTaxes().map((t) => t.kmdInfCode)).toEqual([
      '2',
      '2',
      '2',
      '11',
      '11',
      '11',
      '12',
      '12',
      '12',
    ]);
    expect(eeKmdInfTaxes('1')).toEqual([]);
    expect(eeKmdInfTaxes('2').map((t) => t.xmlid)).toEqual([
      'l10n_ee_vat_out_0_kms_41_1',
      'l10n_ee_vat_out_0_kms_41_2',
      'l10n_ee_vat_out_0_kms_41_3',
    ]);
    expect(eeKmdInfTaxes('11').every((t) => t.typeTaxUse === 'purchase')).toBe(true);
    expect(eeKmdInfTaxes('12').every((t) => t.typeTaxUse === 'purchase')).toBe(true);
  });
});
