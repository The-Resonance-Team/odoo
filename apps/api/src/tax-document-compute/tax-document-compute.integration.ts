import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { computeAll } from '@odoo/pkg-tax';

import {
  createDocumentComputeHarness,
  type DocumentComputeHarness,
} from './tax-document-compute.test-support';

let harness: DocumentComputeHarness;

beforeAll(async () => {
  harness = await createDocumentComputeHarness();
}, 300_000);

afterAll(async () => {
  await harness?.cleanup();
}, 60_000);

describe('TaxDocumentComputeService on disposable PostgreSQL', () => {
  test('materializes an invoice move and feeds computeAll', async () => {
    const result = await harness.service.materializeDocument({
      documentKind: 'account_move',
      documentId: harness.moveId,
    });
    // A posted invoice with no invoice or taxable-supply date uses its accounting date.
    expect(result.documentDate).toBe('2026-02-02');
    expect(result.companyId).toBe(harness.companyId);
    expect(result.isRefund).toBe(false);
    expect(result.documentTaxMode).toBe('tax_excluded');
    expect(result.roundingMethod).toBe('round_per_line');
    expect(result.precisionRounding).toBe(0.01);
    expect(result.taxes).toHaveLength(1);
    const tax = result.taxes[0]!;
    expect(tax.id).toBe(Number(harness.saleTaxId));
    if (tax.amountType === 'group') throw new Error('expected a leaf');
    expect(tax.amount).toBe(10);
    expect(tax.repartitionLines).toHaveLength(4);

    const computed = computeAll({
      priceUnit: 100,
      quantity: 1,
      taxes: [tax],
      roundingMethod: result.roundingMethod,
      precisionRounding: result.precisionRounding,
      documentTaxMode: result.documentTaxMode,
      isRefund: result.isRefund,
    });
    expect(computed.taxesData?.[0]?.taxAmount).toBe(10);
    expect(computed.totalExcluded).toBe(100);
    expect(computed.totalIncluded).toBe(110);
  });

  test('a missing document fails closed', async () => {
    await expect(
      harness.service.materializeDocument({ documentKind: 'account_move', documentId: 999999999n }),
    ).rejects.toMatchObject({ code: 'document_not_found' });
  });
});
