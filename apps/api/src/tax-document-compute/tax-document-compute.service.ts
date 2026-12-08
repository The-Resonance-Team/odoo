import { Injectable } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';
import { computeTaxMap, mapTax } from '@odoo/pkg-tax/fiscal-position';
import {
  selectGroupTaxForDate,
  selectTaxForDate,
  selectTaxRateVersion,
} from '@odoo/pkg-tax/rate-version';
import type { GroupTaxInput, TaxInput, TaxMode } from '@odoo/pkg-tax';
import type { LeafTaxRateVersionInput, TaxRateVersionInput } from '@odoo/pkg-tax/rate-version';

import { todayUtc } from '../common/clock';
import {
  readAccountMove,
  readPosOrder,
  readPurchaseOrder,
  readSaleOrder,
  uniqueIds,
} from './tax-document-compute.documents';
import { fail } from './tax-document-compute.errors';
import {
  isGroupVersion,
  repartitionLineInput,
  taxGroupInput,
  versionInput,
} from './tax-document-compute.rows';
import type { DocumentRead } from './tax-document-compute.documents';
import type { MaterializeRequest, MaterializedTaxes } from './tax-document-compute.types';

interface MaterializedOne {
  readonly tax: TaxInput | GroupTaxInput;
  readonly versions: readonly TaxRateVersionInput[];
}

/**
 * Internal document-to-compute materialization (ADR 0011). Read-only: it
 * resolves a document's document date, collects the taxes of its lines,
 * maps them through the document's fiscal position and returns each tax's
 * complete shared configuration for the version in effect on that date,
 * ready for pkg-tax computeAll. It registers no HTTP route and is not
 * imported by AppModule in this slice; a future trusted internal
 * integration step must import it behind real authorization.
 *
 * Deliberately not implemented here: the document tax mode and
 * `is_refund` inputs of computeAll, price-include special modes, cash-rounding
 * and analytic distribution. The caller supplies those from the document
 * when the full computation is wired.
 */
@Injectable()
export class TaxDocumentComputeService {
  constructor(private readonly prisma: PrismaService) {}

  private async readDocument(request: MaterializeRequest): Promise<DocumentRead> {
    const today = todayUtc();
    switch (request.documentKind) {
      case 'account_move':
        return readAccountMove(this.prisma, request.documentId, today);
      case 'sale_order':
        return readSaleOrder(this.prisma, request.documentId, today);
      case 'purchase_order':
        return readPurchaseOrder(this.prisma, request.documentId, today);
      case 'pos_order':
        return readPosOrder(this.prisma, request.documentId, today);
      default:
        return fail(
          'unsupported_document_type',
          `unsupported document kind: ${String((request as { documentKind?: unknown }).documentKind)}`,
        );
    }
  }

  async materializeDocument(request: MaterializeRequest): Promise<MaterializedTaxes> {
    const read = await this.readDocument(request);
    const options = await this.documentOptions(read.companyId, read.currencyId);
    const taxIds = uniqueIds(read.taxIds);
    const mapped = await this.mapThroughFiscalPosition(taxIds, read.fiscalPositionId);
    return {
      documentDate: read.documentDate,
      companyId: read.companyId,
      currencyId: read.currencyId,
      isRefund: read.isRefund,
      documentTaxMode: read.documentTaxMode,
      roundingMethod: options.roundingMethod,
      precisionRounding: options.precisionRounding,
      taxes: await this.materializeTaxes(mapped, read.documentDate, options.priceInclude),
    };
  }

  /** Company rounding and price include, plus the document currency rounding. */
  private async documentOptions(
    companyId: bigint | null,
    currencyId: bigint | null,
  ): Promise<{
    priceInclude: TaxMode;
    roundingMethod: 'round_per_line' | 'round_globally';
    precisionRounding: number;
  }> {
    const companyAccount =
      companyId === null
        ? null
        : await this.prisma.client.companyAccount.findUnique({
            where: { companyId },
            select: { accountPriceInclude: true, taxCalculationRoundingMethod: true },
          });
    const currency =
      currencyId === null
        ? null
        : await this.prisma.client.currency.findUnique({
            where: { id: currencyId },
            select: { rounding: true },
          });
    return {
      priceInclude: (companyAccount?.accountPriceInclude ?? 'tax_excluded') as TaxMode,
      roundingMethod:
        companyAccount?.taxCalculationRoundingMethod === 'round_globally'
          ? 'round_globally'
          : 'round_per_line',
      precisionRounding:
        currency?.rounding === null || currency?.rounding === undefined
          ? 0.01
          : Number(currency.rounding),
    };
  }

  /**
   * Applies the document's fiscal position to its taxes with pkg-tax
   * (map_tax): the position's tax map comes from the destination taxes and
   * their replaced originals, the per-tax restriction from the position
   * links. Ids cross the pkg-tax seam as exact decimal strings.
   */
  private async mapThroughFiscalPosition(
    taxIds: readonly bigint[],
    fiscalPositionId: bigint | null,
  ): Promise<bigint[]> {
    if (fiscalPositionId === null || taxIds.length === 0) return [...taxIds];
    const positionTaxes = await this.prisma.client.accountFiscalPositionTax.findMany({
      where: { accountFiscalPositionId: fiscalPositionId },
      select: {
        tax: {
          select: {
            id: true,
            alternativeDestinations: { select: { srcTaxId: true } },
          },
        },
      },
    });
    const known = new Map<string, bigint>();
    for (const taxId of taxIds) known.set(taxId.toString(), taxId);
    for (const link of positionTaxes) {
      known.set(link.tax.id.toString(), link.tax.id);
      for (const alt of link.tax.alternativeDestinations)
        known.set(alt.srcTaxId.toString(), alt.srcTaxId);
    }
    const restrictions = await this.prisma.client.accountFiscalPositionTax.findMany({
      where: { accountTaxId: { in: [...taxIds] } },
      select: { accountTaxId: true, accountFiscalPositionId: true },
    });
    const restrictedBy = new Map<string, string[]>();
    for (const row of restrictions) {
      const key = row.accountTaxId.toString();
      restrictedBy.set(key, [
        ...(restrictedBy.get(key) ?? []),
        row.accountFiscalPositionId.toString(),
      ]);
    }
    const taxMap = computeTaxMap(
      positionTaxes.map((link) => ({
        id: link.tax.id.toString(),
        originalTaxIds: link.tax.alternativeDestinations.map((a) => a.srcTaxId.toString()),
      })),
    );
    const mapped = mapTax(
      { id: fiscalPositionId.toString(), taxMap },
      taxIds.map((id) => ({
        id: id.toString(),
        fiscalPositionIds: restrictedBy.get(id.toString()) ?? [],
      })),
    );
    return mapped.map((id) => {
      const key = String(id);
      const found = known.get(key);
      if (found === undefined) fail('mapped_tax_not_found', `mapped tax ${key} was not found`);
      return found;
    });
  }

  /** Materializes each tax in order, duplicates removed by the caller. */
  async materializeTaxes(
    taxIds: readonly bigint[],
    documentDate: string,
    companyPriceInclude: TaxMode,
  ): Promise<(TaxInput | GroupTaxInput)[]> {
    const materialized = await taxIds.reduce<Promise<MaterializedOne[]>>(async (prior, taxId) => {
      const done = await prior;
      done.push(await this.materializeOneTax(taxId, documentDate, companyPriceInclude, new Set()));
      return done;
    }, Promise.resolve([]));
    return materialized.map((m) => m.tax);
  }

  private async materializeOneTax(
    taxId: bigint,
    documentDate: string,
    companyPriceInclude: TaxMode,
    path: ReadonlySet<bigint>,
  ): Promise<MaterializedOne> {
    if (path.has(taxId)) fail('filiation_cycle', `tax filiation cycle at ${taxId}`);
    const row = await this.prisma.client.accountTax.findUnique({
      where: { id: taxId },
      include: {
        taxGroup: true,
        pythonFormula: { select: { formula: true } },
        repartitionLines: {
          orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
          include: { tags: { select: { accountAccountTagId: true } } },
        },
        rateVersions: { orderBy: [{ id: 'asc' }] },
      },
    });
    if (row === null) fail('tax_not_found', `tax ${taxId} was not found`);
    const versions = row.rateVersions.map(versionInput);
    const selected = selectTaxRateVersion(versions, documentDate);

    if (isGroupVersion(selected)) {
      const links = await this.prisma.client.accountTaxFiliation.findMany({
        where: { parentTax: taxId },
        orderBy: { childTax: 'asc' },
        select: { childTax: true },
      });
      const nextPath = new Set([...path, taxId]);
      const children = await links.reduce<Promise<MaterializedOne[]>>(async (prior, link) => {
        const done = await prior;
        done.push(
          await this.materializeOneTax(link.childTax, documentDate, companyPriceInclude, nextPath),
        );
        return done;
      }, Promise.resolve([]));
      const childVersionsById = new Map<number, readonly LeafTaxRateVersionInput[]>(
        children.map((child) => [
          child.tax.id,
          child.versions.filter((v): v is LeafTaxRateVersionInput => v.amountType !== 'group'),
        ]),
      );
      const group: GroupTaxInput = {
        id: Number(row.id),
        sequence: row.sequence,
        amountType: 'group',
        children: children.map((child) => child.tax as TaxInput),
      };
      const materialized = selectGroupTaxForDate(
        group,
        versions.filter(isGroupVersion),
        childVersionsById,
        documentDate,
      );
      return { tax: materialized, versions };
    }

    const leaf: TaxInput = {
      id: Number(row.id),
      sequence: row.sequence,
      amount: Number(row.amount),
      // The stored amount type may be 'group' while this date selects a leaf
      // version: the shape follows the selected type, and selectTaxForDate
      // writes the version's amount and amount type.
      // The selected leaf version carries the type in effect; the stored
      // column may name a different type on other dates.
      amountType: selected.amountType,
      formula: row.pythonFormula?.formula ?? null,
      priceIncludeOverride: row.priceIncludeOverride as TaxInput['priceIncludeOverride'],
      companyPriceInclude,
      includeBaseAmount: row.includeBaseAmount ?? false,
      taxGroup: taxGroupInput(row.taxGroup),
      isBaseAffected: row.isBaseAffected ?? true,
      analytic: row.analytic ?? false,
      taxExigibility: (row.taxExigibility ?? 'on_invoice') as TaxInput['taxExigibility'],
      cashBasisTransitionAccountId:
        row.cashBasisTransitionAccountId === null ? null : Number(row.cashBasisTransitionAccountId),
      repartitionLines: row.repartitionLines.map(repartitionLineInput),
    };
    const leafVersions = versions.filter(
      (v): v is LeafTaxRateVersionInput => v.amountType !== 'group',
    );
    return { tax: selectTaxForDate(leaf, leafVersions, documentDate), versions };
  }
}
