import { describe, expect, test } from 'bun:test';

import type { PrismaService } from '@odoo/pkg-db';
import { TaxRateVersionError } from '@odoo/pkg-tax/rate-version';

import { TaxDocumentComputeService } from './tax-document-compute.service';
import { taxRow, utc, version } from './tax-document-compute.test-fixtures';

/**
 * No-database unit seam: the service reads through Prisma and delegates the
 * version selection to pkg-tax. The stub returns fixed rows; these cases
 * verify the shared-configuration materialization, the version selection by
 * document date, the group shape and the document read + fiscal mapping.
 * Real-Postgres behaviour is a fast-follow (the document seed chain is
 * heavy; the loaders' integration suites cover the schema).
 */
interface StubRows {
  accountTax?: Map<bigint, Record<string, unknown>>;
  filiation?: readonly { childTax: bigint }[];
  companyAccount?: Record<string, unknown> | null;
  currency?: Record<string, unknown> | null;
  accountMove?: Record<string, unknown> | null;
  posOrder?: Record<string, unknown> | null;
  positionTaxes?: readonly Record<string, unknown>[];
  restrictions?: readonly Record<string, unknown>[];
}

function serviceWithStub(rows: StubRows): { service: TaxDocumentComputeService; calls: string[] } {
  const calls: string[] = [];
  const client = {
    accountTax: {
      findUnique: async (args: { where: { id: bigint } }) => {
        calls.push(`accountTax:${args.where.id}`);
        return rows.accountTax?.get(args.where.id) ?? null;
      },
    },
    accountTaxFiliation: {
      findMany: async () => {
        calls.push('filiation');
        return rows.filiation ?? [];
      },
    },
    companyAccount: {
      findUnique: async () => {
        calls.push('companyAccount');
        return rows.companyAccount ?? null;
      },
    },
    currency: {
      findUnique: async () => {
        calls.push('currency');
        return rows.currency ?? null;
      },
    },
    accountMove: {
      findUnique: async () => {
        calls.push('accountMove');
        return rows.accountMove ?? null;
      },
    },
    posOrder: {
      findUnique: async () => {
        calls.push('posOrder');
        return rows.posOrder ?? null;
      },
    },
    accountFiscalPositionTax: {
      findMany: async (args: { where?: { accountTaxId?: unknown } }) => {
        calls.push(args.where?.accountTaxId ? 'restrictions' : 'positionTaxes');
        return args.where?.accountTaxId ? (rows.restrictions ?? []) : (rows.positionTaxes ?? []);
      },
    },
  };
  return {
    service: new TaxDocumentComputeService({ client } as unknown as PrismaService),
    calls,
  };
}

describe('TaxDocumentComputeService.materializeTaxes', () => {
  test('a leaf tax takes the amount of the version in effect and keeps the shared config', async () => {
    const { service } = serviceWithStub({
      accountTax: new Map([
        [
          100n,
          taxRow({
            rateVersions: [version('8', 'percent', utc(2026, 7, 1), utc(2026, 12, 31))],
          }),
        ],
      ]),
      companyAccount: { accountPriceInclude: 'tax_excluded' },
    });
    const taxes = await service.materializeTaxes([100n], '2026-08-15', 'tax_excluded');
    expect(taxes).toHaveLength(1);
    const tax = taxes[0]!;
    if (tax.amountType === 'group') throw new Error('expected a leaf');
    expect(tax.id).toBe(100);
    expect(tax.amountType).toBe('percent');
    expect(tax.amount).toBe(8);
    expect(tax.sequence).toBe(1);
    expect(tax.includeBaseAmount).toBe(false);
    expect(tax.taxGroup?.name).toBe('VAT');
    expect(tax.repartitionLines).toHaveLength(2);
    expect(tax.repartitionLines?.[1]?.factorPercent).toBe(100);
    expect(tax.repartitionLines?.[1]?.accountId).toBe(900);
    expect(tax.repartitionLines?.[1]?.tagIds).toEqual([5]);
  });

  test('a date no version covers is a clear error, never a fallback', async () => {
    const { service } = serviceWithStub({
      accountTax: new Map([
        [100n, taxRow({ rateVersions: [version('8', 'percent', utc(2026, 7, 1), null)] })],
      ]),
      companyAccount: null,
    });
    let caught: unknown;
    try {
      await service.materializeTaxes([100n], '2026-06-30', 'tax_excluded');
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(TaxRateVersionError);
    expect((caught as TaxRateVersionError).code).toBe('no_version_for_date');
  });

  test('a group version materializes the children', async () => {
    const { service } = serviceWithStub({
      accountTax: new Map([
        [100n, taxRow({ amountType: 'group', rateVersions: [version('0', 'group')] })],
        [200n, taxRow({ id: 200n, rateVersions: [version('5', 'percent')] })],
      ]),
      filiation: [{ childTax: 200n }],
      companyAccount: null,
    });
    const taxes = await service.materializeTaxes([100n], '2026-08-15', 'tax_excluded');
    const group = taxes[0]!;
    expect(group.amountType).toBe('group');
    if (group.amountType !== 'group') throw new Error('expected a group');
    expect(group.children).toHaveLength(1);
    expect(group.children[0]!.amount).toBe(5);
  });

  test('a stored leaf tax whose date selects a group version returns the group shape', async () => {
    const { service } = serviceWithStub({
      accountTax: new Map([
        [100n, taxRow({ amountType: 'percent', rateVersions: [version('0', 'group')] })],
        [200n, taxRow({ id: 200n, rateVersions: [version('5', 'percent')] })],
      ]),
      filiation: [{ childTax: 200n }],
      companyAccount: null,
    });
    const taxes = await service.materializeTaxes([100n], '2026-08-15', 'tax_excluded');
    expect(taxes[0]!.amountType).toBe('group');
  });

  test('a missing tax fails closed', async () => {
    const { service } = serviceWithStub({ accountTax: new Map(), companyAccount: null });
    await expect(
      service.materializeTaxes([999n], '2026-08-15', 'tax_excluded'),
    ).rejects.toMatchObject({ code: 'tax_not_found' });
  });
});

describe('TaxDocumentComputeService.materializeDocument', () => {
  test('an invoice move resolves its document date, maps its tax and materializes it', async () => {
    const { service, calls } = serviceWithStub({
      accountMove: {
        companyId: 1n,
        currencyId: 7n,
        moveType: 'out_invoice',
        state: 'draft',
        date: utc(2026, 1, 10),
        invoiceDate: utc(2026, 2, 2),
        taxableSupplyDate: null,
        documentTaxMode: 'tax_included',
        fiscalPositionId: 10n,
        accountMoveLines: [{ taxes: [{ accountTaxId: 100n }] }],
      },
      positionTaxes: [{ tax: { id: 200n, alternativeDestinations: [{ srcTaxId: 100n }] } }],
      restrictions: [{ accountTaxId: 100n, accountFiscalPositionId: 10n }],
      accountTax: new Map([[200n, taxRow({ id: 200n, rateVersions: [version('7', 'percent')] })]]),
      companyAccount: {
        accountPriceInclude: 'tax_included',
        taxCalculationRoundingMethod: 'round_globally',
      },
      currency: { rounding: '0.001' },
    });
    const result = await service.materializeDocument({
      documentKind: 'account_move',
      documentId: 1n,
    });
    expect(result.documentDate).toBe('2026-02-02');
    expect(result.companyId).toBe(1n);
    expect(result.currencyId).toBe(7n);
    expect(result.isRefund).toBe(false);
    expect(result.documentTaxMode).toBe('tax_included');
    expect(result.roundingMethod).toBe('round_globally');
    expect(result.precisionRounding).toBe(0.001);
    expect(result.taxes).toHaveLength(1);
    const first = result.taxes[0]!;
    expect(first.id).toBe(200);
    if (first.amountType === 'group') throw new Error('expected a leaf');
    expect(first.amount).toBe(7);
    // The original tax is mapped away: only the destination is materialized.
    expect(calls).toContain('accountTax:200');
    expect(calls).not.toContain('accountTax:100');
  });

  test('a POS order reads its document date and line taxes', async () => {
    const { service } = serviceWithStub({
      posOrder: {
        companyId: 1n,
        dateOrder: new Date('2026-06-30T18:00:00.000Z'),
        partner: { timezone: 'Asia/Ho_Chi_Minh' },
        posOrderLines: [{ taxes: [{ accountTaxId: 100n }] }],
      },
      accountTax: new Map([[100n, taxRow()]]),
      companyAccount: { accountPriceInclude: 'tax_excluded' },
      currency: null,
    });
    const result = await service.materializeDocument({
      documentKind: 'pos_order',
      documentId: 1n,
    });
    expect(result.documentDate).toBe('2026-07-01');
    expect(result.currencyId).toBeNull();
    expect(result.taxes).toHaveLength(1);
  });

  test('a missing document fails closed', async () => {
    const { service } = serviceWithStub({ accountMove: null });
    await expect(
      service.materializeDocument({ documentKind: 'account_move', documentId: 1n }),
    ).rejects.toMatchObject({ code: 'document_not_found' });
  });

  test('an unknown document kind fails closed', async () => {
    const { service } = serviceWithStub({});
    await expect(
      service.materializeDocument({ documentKind: 'ledger' as never, documentId: 1n }),
    ).rejects.toMatchObject({ code: 'unsupported_document_type' });
  });
});
