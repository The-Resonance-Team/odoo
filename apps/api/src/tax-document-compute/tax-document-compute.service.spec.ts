import { describe, expect, test } from 'bun:test';

import type { PrismaService } from '@odoo/pkg-db';
import { TaxRateVersionError } from '@odoo/pkg-tax/rate-version';

import { TaxDocumentComputeService } from './tax-document-compute.service';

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
  accountMove?: Record<string, unknown> | null;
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
    accountMove: {
      findUnique: async () => {
        calls.push('accountMove');
        return rows.accountMove ?? null;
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

const utc = (year: number, month: number, day: number): Date =>
  new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));

const taxGroup = {
  id: 1n,
  name: { en_US: 'VAT' },
  sequence: 10,
  companyId: 1n,
  countryId: 1n,
  precedingSubtotal: null,
  posReceiptLabel: null,
};

function taxRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 100n,
    name: { en_US: 'VAT 10' },
    typeTaxUse: 'sale',
    taxScope: null,
    amountType: 'percent',
    isDomestic: true,
    active: true,
    companyId: 1n,
    sequence: 1,
    amount: '10',
    description: null,
    invoiceLabel: null,
    priceIncludeOverride: null,
    includeBaseAmount: false,
    isBaseAffected: true,
    analytic: false,
    taxGroupId: 1n,
    taxGroup,
    taxExigibility: 'on_invoice',
    cashBasisTransitionAccountId: null,
    countryId: 1n,
    invoiceLegalNotes: null,
    pythonFormula: null,
    repartitionLines: [
      {
        id: 11n,
        factorPercent: '100',
        repartitionType: 'base',
        documentType: 'invoice',
        accountId: null,
        taxId: 100n,
        companyId: 1n,
        sequence: 1,
        useInTaxClosing: false,
        tags: [],
      },
      {
        id: 12n,
        factorPercent: '100',
        repartitionType: 'tax',
        documentType: 'invoice',
        accountId: 900n,
        taxId: 100n,
        companyId: 1n,
        sequence: 1,
        useInTaxClosing: true,
        tags: [{ accountAccountTagId: 5n }],
      },
    ],
    rateVersions: [
      {
        id: 21n,
        taxId: 100n,
        amountType: 'percent',
        amount: '10',
        effectiveFrom: null,
        effectiveTo: null,
      },
    ],
    ...overrides,
  };
}

const version = (
  amount: string,
  amountType: string,
  from: Date | null = null,
  to: Date | null = null,
): Record<string, unknown> => ({
  id: 21n,
  taxId: 100n,
  amountType,
  amount,
  effectiveFrom: from,
  effectiveTo: to,
});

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
    const taxes = await service.materializeTaxes([100n], '2026-08-15', 1n);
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
      await service.materializeTaxes([100n], '2026-06-30', 1n);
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
    const taxes = await service.materializeTaxes([100n], '2026-08-15', 1n);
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
    const taxes = await service.materializeTaxes([100n], '2026-08-15', 1n);
    expect(taxes[0]!.amountType).toBe('group');
  });

  test('a missing tax fails closed', async () => {
    const { service } = serviceWithStub({ accountTax: new Map(), companyAccount: null });
    await expect(service.materializeTaxes([999n], '2026-08-15', 1n)).rejects.toMatchObject({
      code: 'tax_not_found',
    });
  });
});

describe('TaxDocumentComputeService.materializeDocument', () => {
  test('an invoice move resolves its document date, maps its tax and materializes it', async () => {
    const { service, calls } = serviceWithStub({
      accountMove: {
        companyId: 1n,
        moveType: 'out_invoice',
        state: 'draft',
        date: utc(2026, 1, 10),
        invoiceDate: utc(2026, 2, 2),
        taxableSupplyDate: null,
        fiscalPositionId: 10n,
        accountMoveLines: [{ taxes: [{ accountTaxId: 100n }] }],
      },
      positionTaxes: [{ tax: { id: 200n, alternativeDestinations: [{ srcTaxId: 100n }] } }],
      restrictions: [{ accountTaxId: 100n, accountFiscalPositionId: 10n }],
      accountTax: new Map([[200n, taxRow({ id: 200n, rateVersions: [version('7', 'percent')] })]]),
      companyAccount: { accountPriceInclude: 'tax_excluded' },
    });
    const result = await service.materializeDocument({
      documentKind: 'account_move',
      documentId: 1n,
    });
    expect(result.documentDate).toBe('2026-02-02');
    expect(result.companyId).toBe(1n);
    expect(result.taxes).toHaveLength(1);
    const first = result.taxes[0]!;
    expect(first.id).toBe(200);
    if (first.amountType === 'group') throw new Error('expected a leaf');
    expect(first.amount).toBe(7);
    // The original tax is mapped away: only the destination is materialized.
    expect(calls).toContain('accountTax:200');
    expect(calls).not.toContain('accountTax:100');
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
