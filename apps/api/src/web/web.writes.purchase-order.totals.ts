import { computePurchaseLineAmount, computePurchaseOrderAmounts } from '@odoo/addon-purchase';
import type { BaseLineInput, CompanyInput, CurrencyInput, TaxInput } from '@odoo/pkg-tax';

import { resolveTranslatedText } from '../common/translated-text';

import type { WriteClient } from './web.writes';

interface TaxGroupRow {
  readonly id: bigint;
  readonly name: unknown;
  readonly sequence: number | null;
  readonly precedingSubtotal: unknown;
  readonly posReceiptLabel: string | null;
}

interface TaxRow {
  readonly id: bigint;
  readonly sequence: number;
  readonly amount: unknown;
  readonly amountType: string;
  readonly priceIncludeOverride: string | null;
  readonly includeBaseAmount: boolean | null;
  readonly isBaseAffected: boolean | null;
  readonly taxGroupId: bigint;
  readonly taxGroup: TaxGroupRow | null;
}

interface LineTaxRow {
  readonly tax: TaxRow | null;
}

interface PurchaseLineComputeRow {
  readonly id: bigint;
  readonly displayType: string | null;
  readonly priceUnit: unknown;
  readonly productQty: unknown;
  readonly discount: unknown;
  readonly taxes: readonly LineTaxRow[];
}

interface PurchaseOrderComputeRow {
  readonly id: bigint;
  readonly documentTaxMode: string | null;
  readonly currency: {
    readonly id: bigint;
    readonly rounding: unknown;
    readonly decimalPlaces: number | null;
  } | null;
  readonly company: {
    readonly currency: {
      readonly id: bigint;
      readonly rounding: unknown;
      readonly decimalPlaces: number | null;
    };
  } | null;
  readonly purchaseOrderLines: readonly PurchaseLineComputeRow[];
}

interface PurchaseOrderComputeDelegate {
  findMany(args: {
    readonly where: { readonly id: { readonly in: bigint[] } };
    readonly select: Record<string, unknown>;
  }): Promise<PurchaseOrderComputeRow[]>;
  update(args: {
    readonly where: { readonly id: bigint };
    readonly data: Record<string, unknown>;
  }): Promise<unknown>;
}

interface PurchaseLineComputeDelegate {
  update(args: {
    readonly where: { readonly id: bigint };
    readonly data: Record<string, unknown>;
  }): Promise<unknown>;
}

const computeSelect = {
  id: true,
  documentTaxMode: true,
  currency: { select: { id: true, rounding: true, decimalPlaces: true } },
  company: {
    select: {
      currency: { select: { id: true, rounding: true, decimalPlaces: true } },
    },
  },
  purchaseOrderLines: {
    select: {
      id: true,
      displayType: true,
      priceUnit: true,
      productQty: true,
      discount: true,
      taxes: {
        select: {
          tax: {
            select: {
              id: true,
              sequence: true,
              amount: true,
              amountType: true,
              priceIncludeOverride: true,
              includeBaseAmount: true,
              isBaseAffected: true,
              taxGroupId: true,
              taxGroup: {
                select: {
                  id: true,
                  name: true,
                  sequence: true,
                  precedingSubtotal: true,
                  posReceiptLabel: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
  },
} as const;

/**
 * Only percentage taxes stored on PurchaseOrderLineTax are passed to pkg-tax.
 * Group, fixed, division and formula taxes are skipped rather than guessed from
 * repartition lines or tax-rate version tables; fiscal positions, non-deductible
 * taxes and cash rounding are likewise out of scope.
 */
function percentTaxes(edges: readonly LineTaxRow[]): TaxInput[] {
  const taxes: TaxInput[] = [];
  for (const edge of edges) {
    const tax = edge.tax;
    if (tax === null || tax.amountType !== 'percent') continue;
    const group = tax.taxGroup;
    const priceIncludeOverride =
      tax.priceIncludeOverride === 'tax_included' || tax.priceIncludeOverride === 'tax_excluded'
        ? tax.priceIncludeOverride
        : null;
    taxes.push({
      id: Number(tax.id),
      sequence: tax.sequence,
      amount: Number(tax.amount),
      amountType: 'percent',
      priceIncludeOverride,
      includeBaseAmount: tax.includeBaseAmount === true,
      isBaseAffected: tax.isBaseAffected !== false,
      taxGroup: {
        id: Number(group?.id ?? tax.taxGroupId),
        name: resolveTranslatedText(group?.name) ?? '',
        sequence: group?.sequence ?? 10,
        precedingSubtotal: resolveTranslatedText(group?.precedingSubtotal),
        posReceiptLabel: group?.posReceiptLabel ?? null,
      },
    });
  }
  return taxes;
}

/**
 * Odoo uses order.currency_id or company.currency_id
 * (_prepare_base_line_for_taxes_computation, purchase_order_line.py:167-186;
 * _amount_all, purchase_order.py:32-48). Fallback rounding matches sale.order.
 */
function currencyOf(order: PurchaseOrderComputeRow): CurrencyInput {
  const currency = order.currency ?? order.company?.currency;
  return {
    id: currency === undefined || currency === null ? 0 : Number(currency.id),
    rounding: currency?.rounding == null ? 0.01 : Number(currency.rounding),
    decimalPlaces: currency?.decimalPlaces == null ? 2 : currency.decimalPlaces,
  };
}

function baseLineOf(
  line: PurchaseLineComputeRow,
  currency: CurrencyInput,
  documentTaxMode: 'tax_excluded' | 'tax_included',
): BaseLineInput {
  return {
    id: Number(line.id),
    priceUnit: Number(line.priceUnit ?? 0),
    quantity: Number(line.productQty ?? 0),
    discount: Number(line.discount ?? 0),
    taxes: percentTaxes(line.taxes ?? []),
    currency,
    rate: 1,
    documentTaxMode,
  };
}

/**
 * Recomputes the stored line amounts and order totals in the write transaction.
 * Odoo 20: purchase_order_line.py:152-165 (_compute_amount),
 * purchase_order_line.py:167-186 (_prepare_base_line_for_taxes_computation) and
 * purchase_order.py:32-48 (_amount_all), through the ported
 * @odoo/addon-purchase / @odoo/pkg-tax arithmetic.
 */
export async function syncPurchaseOrderTotals(
  tx: WriteClient,
  orderIds: readonly bigint[],
): Promise<void> {
  if (orderIds.length === 0) return;
  const orderDelegate = tx.purchaseOrder;
  const lineDelegate = tx.purchaseOrderLine;
  if (orderDelegate === undefined || orderDelegate === null) {
    throw new Error('Prisma delegate purchaseOrder is missing');
  }
  if (lineDelegate === undefined || lineDelegate === null) {
    throw new Error('Prisma delegate purchaseOrderLine is missing');
  }
  const orderClient = orderDelegate as PurchaseOrderComputeDelegate;
  const lineClient = lineDelegate as PurchaseLineComputeDelegate;
  const orders = await orderClient.findMany({
    where: { id: { in: [...orderIds] } },
    select: computeSelect,
  });
  for (const order of orders) {
    const currency = currencyOf(order);
    const company: CompanyInput = {
      currency,
      taxCalculationRoundingMethod: 'round_per_line',
    };
    const documentTaxMode =
      order.documentTaxMode === 'tax_included' ? 'tax_included' : 'tax_excluded';
    const baseLines = order.purchaseOrderLines.map((line) =>
      baseLineOf(line, currency, documentTaxMode),
    );
    for (let i = 0; i < order.purchaseOrderLines.length; i++) {
      const line = order.purchaseOrderLines[i]!;
      const amounts = computePurchaseLineAmount(baseLines[i]!, company);
      // eslint-disable-next-line no-await-in-loop -- commands and recompute run in order
      await lineClient.update({
        where: { id: line.id },
        data: {
          priceSubtotal: amounts.priceSubtotal,
          priceTotal: amounts.priceTotal,
          priceTax: amounts.priceTax,
        },
      });
    }
    // _amount_all excludes display_type lines from the order totals.
    const pricedLines = order.purchaseOrderLines.flatMap((line, index) =>
      line.displayType ? [] : [baseLines[index]!],
    );
    const amounts = computePurchaseOrderAmounts({ lines: pricedLines, currency, company });
    // eslint-disable-next-line no-await-in-loop -- one order at a time
    await orderClient.update({
      where: { id: order.id },
      data: {
        amountUntaxed: amounts.amountUntaxed,
        amountTax: amounts.amountTax,
        amountTotal: amounts.amountTotal,
        amountTotalCc: amounts.amountTotalCc,
      },
    });
  }
}
