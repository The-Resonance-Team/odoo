import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { TaxOptionError } from '@odoo/pkg-tax';

import {
  createTaxOptionPolicyHarness,
  type TaxOptionPolicyHarness,
} from './tax-option-policy.test-support';

let harness: TaxOptionPolicyHarness;

beforeAll(async () => {
  harness = await createTaxOptionPolicyHarness();
}, 300_000);

afterAll(async () => {
  await harness?.cleanup();
}, 60_000);

describe('TaxOptionPolicyService on disposable PostgreSQL', () => {
  test('the first localization load enables its defaults and a reload keeps them', async () => {
    expect(await harness.service.getEnabled(harness.companyId)).toEqual([]);
    expect(await harness.service.enableLocalizationDefaults(harness.companyId, 'US')).toEqual([
      'us-keep-zero-tax-lines',
    ]);
    expect(await harness.service.getEnabled(harness.companyId)).toEqual(['us-keep-zero-tax-lines']);
    // A reload finds the row and inserts nothing.
    await harness.service.enableLocalizationDefaults(harness.companyId, 'US');
    expect(await harness.service.getEnabled(harness.companyId)).toEqual(['us-keep-zero-tax-lines']);
  });

  test('a company can disable a default and a reload does not re-enable it', async () => {
    await harness.service.setEnabled(harness.companyId, []);
    expect(await harness.service.getEnabled(harness.companyId)).toEqual([]);
    await harness.service.enableLocalizationDefaults(harness.companyId, 'US');
    expect(await harness.service.getEnabled(harness.companyId)).toEqual([]);
    const stored = await harness.pg.query<{ enabled: boolean }>(
      `SELECT enabled FROM company_tax_option WHERE option_id = 'us-keep-zero-tax-lines'`,
    );
    expect(stored.rows).toEqual([{ enabled: false }]);
  });

  test('an accepted set is stored and read back in catalog order', async () => {
    const saved = await harness.service.setEnabled(harness.companyId, [
      'pt-included-rounding',
      'withholding-taxes-excluded-from-totals',
    ]);
    expect(saved).toEqual(['withholding-taxes-excluded-from-totals', 'pt-included-rounding']);
    expect(await harness.service.getEnabled(harness.companyId)).toEqual(saved);
  });

  test('a conflicting set is rejected with the pair and nothing is saved', async () => {
    const before = await harness.service.getEnabled(harness.companyId);
    let caught: unknown;
    try {
      await harness.service.setEnabled(harness.companyId, [
        'pt-included-rounding',
        'us-keep-zero-tax-lines',
      ]);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(TaxOptionError);
    expect((caught as TaxOptionError).code).toBe('conflicting_options');
    expect((caught as TaxOptionError).conflict).toEqual([
      'us-keep-zero-tax-lines',
      'pt-included-rounding',
    ]);
    // Nothing was partially saved: the previous policy is intact.
    expect(await harness.service.getEnabled(harness.companyId)).toEqual(before);
  });

  test('an unknown option is rejected and nothing is saved', async () => {
    const before = await harness.service.getEnabled(harness.companyId);
    await expect(
      harness.service.setEnabled(harness.companyId, ['not-an-option']),
    ).rejects.toMatchObject({ code: 'unknown_option' });
    expect(await harness.service.getEnabled(harness.companyId)).toEqual(before);
  });
});
