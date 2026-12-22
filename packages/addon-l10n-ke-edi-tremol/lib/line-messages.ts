import { concatBytes, joinBytes } from './bytes';
import { encodeCp1251 } from './cp1251';
import { l10nKeFmt } from './format';
import { formatPythonFixed, pythonFloatStr, pythonRound, trimFixedZeros } from './python-compat';
import { wireTaxRate } from './wire-tax-rate';

/** One tax of `_prepare_invoice_aggregated_taxes()['tax_details_per_record']`. */
export interface KeLineTaxDetail {
  /** `account.tax.amount`, in percent. */
  readonly amount: number;
  readonly baseAmountCurrency: number;
  readonly taxAmountCurrency: number;
}

/** `account.tax.l10n_ke_item_code_id`, dereferenced to plain values. */
export interface KeItemCode {
  readonly code: string | null;
  readonly description: string | null;
  /** `l10n_ke.item.code.tax_rate` (stored selection value). */
  readonly taxRate: string | null;
}

/** One `account.move.line` value the line serialiser reads. */
export interface KeInvoiceLine {
  readonly id: number;
  readonly displayType: string;
  readonly quantity: number;
  /** `line.price_total` (tax included), used by the filters. */
  readonly priceTotal: number;
  /** `line.price_subtotal`, used to recognise a global discount line. */
  readonly priceSubtotal: number;
  readonly priceUnit: number;
  readonly discount: number;
  /** `line.label`, the article name sent to the device. */
  readonly label: string;
  readonly uomName: string | null;
  /** Ids of `line.tax_ids.flatten_taxes_hierarchy()`, for discount matching. */
  readonly flattenedTaxIds: readonly number[];
  /** `line.tax_ids[0].l10n_ke_item_code_id`, or null when unset. */
  readonly itemCode: KeItemCode | null;
  readonly taxDetails: readonly KeLineTaxDetail[];
  /** `line.currency_id.decimal_places`. */
  readonly currencyDecimalPlaces: number;
}

export interface KeLinesMessagesInput {
  readonly lines: readonly KeInvoiceLine[];
  /** The device currency rate, see `keCurrencyRate`. */
  readonly currencyRate: number;
}

/** Command: sale of article (account_move.py:240). */
export const KE_SALE_OF_ARTICLE = 0x31;

/**
 * The discount redistribution of `_l10n_ke_cu_lines_messages`
 * (l10n_ke_edi_tremol/models/account_move.py:170-205): a negative "global
 * discount" line is spread over the positive lines that share the same
 * flattened tax set, largest line first, as additional discount percentages.
 * Returns the (possibly overridden) discount per positive line id.
 */
export function distributeDiscounts(lines: readonly KeInvoiceLine[]): Map<number, number> {
  const isDiscountLine = (line: KeInvoiceLine): boolean => line.priceSubtotal < 0;
  const isCandidate = (discountLine: KeInvoiceLine, other: KeInvoiceLine): boolean => {
    const left = new Set(discountLine.flattenedTaxIds);
    const right = new Set(other.flattenedTaxIds);
    return left.size === right.size && [...left].every((id) => right.has(id));
  };

  const eligible = lines.filter(
    (line) => line.displayType === 'product' && line.quantity && line.priceTotal,
  );
  const discounts = new Map<number, number>();
  for (const line of eligible) if (line.priceTotal > 0) discounts.set(line.id, line.discount);

  for (const line of eligible) {
    if (!isDiscountLine(line)) continue;
    const candidates = eligible
      .filter((other) => !isDiscountLine(other) && isCandidate(other, line))
      .sort((a, b) => b.priceUnit * b.quantity - a.priceUnit * a.quantity);
    let toDiscount = Math.abs(line.priceUnit * line.quantity);
    for (const candidate of candidates) {
      const current = discounts.get(candidate.id);
      if (current === undefined) {
        // Odoo would raise KeyError here; a candidate without a discount
        // entry is a line whose price_total was not positive.
        throw new Error(`discount candidate ${candidate.id} has no discount entry`);
      }
      const stillToDiscount = Math.abs(
        (candidate.priceUnit * candidate.quantity * (100.0 - current)) / 100.0,
      );
      if (toDiscount >= stillToDiscount) {
        discounts.set(candidate.id, 100.0);
        toDiscount -= stillToDiscount;
      } else {
        const rest = Math.abs((toDiscount / (candidate.priceUnit * candidate.quantity)) * 100.0);
        discounts.set(candidate.id, current + rest);
        break;
      }
    }
  }
  return discounts;
}

/**
 * `_l10n_ke_cu_lines_messages`
 * (l10n_ke_edi_tremol/models/account_move.py:157-242): one 0x31 command per
 * product line with a positive tax-included total. The unit price is rebuilt
 * from the VAT line details, the VAT percentage is the one tax whose amount is
 * 16, 8 or 0, and the item code supplies the KRA code, description and wire
 * VAT class. `taxDetails` stands in for the ORM
 * `_prepare_invoice_aggregated_taxes()` (account_move.py:208).
 */
export function serializeLineMessages(input: KeLinesMessagesInput): Uint8Array[] {
  const discounts = distributeDiscounts(input.lines);
  const messages: Uint8Array[] = [];
  const lines = input.lines.filter(
    (line) =>
      line.displayType === 'product' &&
      line.quantity &&
      line.priceTotal > 0 &&
      !((discounts.get(line.id) ?? 0) >= 100),
  );

  for (const line of lines) {
    // Here the original discount is used: the distributed discount has not
    // been applied to price_total (account_move.py:210).
    let priceTotal = 0;
    let percentage = 0;
    const itemCode = line.itemCode;
    for (const tax of line.taxDetails) {
      if (tax.amount === 16 || tax.amount === 8 || tax.amount === 0) {
        priceTotal = Math.abs(tax.baseAmountCurrency) + Math.abs(tax.taxAmountCurrency);
        percentage = tax.amount;
      }
    }
    const price =
      pythonRound(
        ((priceTotal / Math.abs(line.quantity)) * 100) / (100 - line.discount),
        line.currencyDecimalPlaces,
      ) * input.currencyRate;
    const priceText = trimFixedZeros(formatPythonFixed(price, 5));
    const uom = line.uomName ?? '';

    const fields = [
      l10nKeFmt(line.label, 36),
      l10nKeFmt(wireTaxRate(itemCode?.taxRate), 1),
      encodeCp1251(priceText.slice(0, 15)),
      l10nKeFmt(uom, 3),
      encodeCp1251((itemCode?.code ?? '').padEnd(10)),
      l10nKeFmt(itemCode?.description ?? '', 20),
      encodeCp1251(pythonFloatStr(percentage).slice(0, 5)),
    ];
    const quantity = encodeCp1251(pythonFloatStr(Math.abs(line.quantity)).slice(0, 10));
    const parts = [joinBytes(fields, 0x3b), encodeCp1251('*'), quantity];

    const discount = discounts.get(line.id);
    if (discount) {
      const sign = discount > 0 ? '-' : '+';
      parts.push(
        encodeCp1251(','),
        encodeCp1251(sign + pythonFloatStr(Math.abs(discount)).slice(0, 6)),
        encodeCp1251('%'),
      );
    }
    messages.push(concatBytes([Uint8Array.of(KE_SALE_OF_ARTICLE), concatBytes(parts)]));
  }
  return messages;
}
