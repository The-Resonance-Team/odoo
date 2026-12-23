import { pythonFloatRepr } from './python-repr';
import { ediRound } from './rounding';

/**
 * One `account.tax` of a POS line as the ETA mapping reads it
 * (l10n_eg_edi_pos/models/pos_order.py:264-286). `taxAmount` is what
 * `compute_all` returned for the line (`tax_details['taxes'][*]['amount']`);
 * the tax computation itself is pkg-tax's job.
 */
export interface EtaLineTax {
  readonly id: number;
  /** `account.tax.l10n_eg_eta_code`, e.g. `t1_v009`. */
  readonly etaCode: string;
  /** `account.tax.amount`. */
  readonly amount: number;
  readonly amountType: 'percent' | 'division' | 'fixed' | 'code' | 'group';
  /** The tax amount of this line, from `compute_all`. */
  readonly taxAmount: number;
}

/** One `pos.order.line` with the values the receipt builder reads. */
export interface EtaPosLine {
  readonly priceUnit: number;
  readonly discount: number;
  readonly qty: number;
  readonly priceSubtotal: number;
  readonly priceSubtotalIncl: number;
  readonly taxes: readonly EtaLineTax[];
  readonly productId: number;
  /** `product_id.display_name`, the fallback description. */
  readonly productName: string;
  /** `line.full_product_name`, preferred when set. */
  readonly fullProductName?: string | null;
  /** `product_id.l10n_eg_eta_code`. */
  readonly itemCode?: string | null;
  /** `product_uom_id.l10n_eg_unit_code_id.code`. */
  readonly uomCode?: string | null;
}

export interface EtaTaxableItem {
  readonly taxType: string;
  readonly amount: number;
  readonly subType: string;
  readonly rate: number;
}

export interface EtaCommercialDiscount {
  readonly amount: number;
  readonly description: string;
  readonly rate: number;
}

export interface EtaItemData {
  readonly internalCode: string;
  readonly description: string;
  readonly itemType: 'GS1';
  readonly itemCode: string;
  readonly unitType: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly netSale: number;
  readonly totalSale: number;
  readonly total: number;
  readonly taxableItems: readonly EtaTaxableItem[];
  readonly commercialDiscountData: readonly EtaCommercialDiscount[];
}

export interface EtaGlobalDiscount {
  readonly amount: number;
  readonly description: string;
  rate?: number;
}

export interface EtaItemTotals {
  readonly total: number;
  readonly totalNet: number;
  readonly totalDiscount: number;
  readonly totalSale: number;
  readonly totalExtraDiscount: number;
}

export interface EtaTaxTotal {
  readonly taxType: string;
  readonly amount: number;
}

export interface EtaItemDataResult {
  readonly itemData: readonly EtaItemData[];
  readonly globalDiscounts: readonly EtaGlobalDiscount[];
  readonly totals: EtaItemTotals;
  readonly taxTotals: readonly EtaTaxTotal[];
}

const displayName = (line: EtaPosLine): string => line.fullProductName || line.productName;

/**
 * `pos.order._l10n_eg_edi_pos_build_item_data`
 * (l10n_eg_edi_pos/models/pos_order.py:251-320).
 *
 * Each line is rounded with `_l10n_eg_edi_round`: the unit price at 2 digits,
 * the subtotals and the before-discount sale at 5. A line whose unit price is
 * negative and which is not part of a refund becomes a global discount
 * (`extraReceiptDiscountData`) instead of an item; on a refund every line stays
 * an item. Taxable items come one per tax from `l10n_eg_eta_code` split on
 * `_` (type before, sub-type after, both uppercased); a fixed tax reports rate
 * 0. Tax totals accumulate per tax id in first-seen order and are rounded once
 * at the end.
 */
export function buildEtaItemData(
  lines: readonly EtaPosLine[],
  isRefund: boolean,
): EtaItemDataResult {
  const itemData: EtaItemData[] = [];
  const globalDiscounts: EtaGlobalDiscount[] = [];
  const totals = {
    total: 0.0,
    totalNet: 0.0,
    totalDiscount: 0.0,
    totalSale: 0.0,
    totalExtraDiscount: 0.0,
  };
  const taxTotals = new Map<number, { taxType: string; amount: number }>();

  for (const line of lines) {
    const priceUnit = ediRound(line.priceUnit, 2);
    const rateBeforeDiscount =
      line.discount > 0 && line.discount < 100 ? 1 - line.discount / 100 : 1;
    const netSale = Math.abs(ediRound(line.priceSubtotal));
    const lineTotal = Math.abs(ediRound(line.priceSubtotalIncl));
    const totalSale = Math.abs(ediRound(line.priceSubtotal / rateBeforeDiscount));

    if (isRefund || line.priceUnit >= 0) {
      const taxableItems: EtaTaxableItem[] = [];
      for (const tax of line.taxes) {
        const [typePart = '', subPart = ''] = tax.etaCode.split('_');
        const taxType = typePart.toUpperCase();
        const subType = subPart.toUpperCase();
        taxableItems.push({
          taxType,
          amount: ediRound(Math.abs(tax.taxAmount)),
          subType,
          rate: tax.amountType !== 'fixed' ? Math.abs(tax.amount) : 0,
        });
        const existing = taxTotals.get(tax.id);
        if (existing) {
          existing.amount += Math.abs(tax.taxAmount);
        } else {
          taxTotals.set(tax.id, { taxType, amount: Math.abs(tax.taxAmount) });
        }
      }
      const discountAmount = ediRound(totalSale - netSale);
      totals.totalDiscount += Math.abs(discountAmount);
      totals.totalSale += totalSale;
      totals.totalNet += netSale;
      totals.total += lineTotal;
      itemData.push({
        internalCode: String(line.productId),
        description: displayName(line),
        itemType: 'GS1',
        itemCode: line.itemCode || '',
        unitType: line.uomCode || '',
        quantity: Math.abs(line.qty),
        unitPrice: priceUnit,
        netSale,
        totalSale,
        total: lineTotal,
        taxableItems,
        commercialDiscountData: line.discount
          ? [
              {
                amount: discountAmount,
                description: `${pythonFloatRepr(line.discount)}% Discount`,
                rate: line.discount,
              },
            ]
          : [],
      });
    } else {
      totals.totalExtraDiscount += lineTotal;
      globalDiscounts.push({ amount: lineTotal, description: displayName(line) });
    }
  }

  for (const discount of globalDiscounts) {
    discount.rate = totals.totalNet ? ediRound(discount.amount / (totals.totalNet / 100)) : 0;
  }
  for (const taxTotal of taxTotals.values()) {
    taxTotal.amount = ediRound(taxTotal.amount);
  }

  return {
    itemData,
    globalDiscounts,
    totals,
    taxTotals: [...taxTotals.values()],
  };
}
