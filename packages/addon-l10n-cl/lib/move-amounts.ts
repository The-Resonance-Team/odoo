// Pure port of the Chile account.move amount helpers.
//
// Source: odoo-old/addons/l10n_cl/models/account_move.py:190-283 (Odoo 20 @
// 67611077d3ee). Recordsets and report rendering stay in the caller: these
// functions take plain line values and return the figures Odoo's QWeb
// templates consume.
import { roundCurrency } from '@odoo/pkg-currency';
import { floatRepr } from '@odoo/pkg-tax';

import { pythonRound } from './python-compat';

/** The res.currency fields the computations round with. */
export interface ClCurrencyInfo {
  readonly name: string;
  readonly decimalPlaces: number;
  /** `res.currency.rounding`. */
  readonly rounding: number;
}

/** The `tax_line_id` values read from a tax line. */
export interface ClMoveTaxRef {
  readonly siiCode: number | null;
  readonly amount: number;
}

/** One account.move.line as read by _l10n_cl_get_amounts. */
export interface ClAmountLine {
  readonly taxLine: ClMoveTaxRef | null;
  /** 'product', 'tax', 'payment_term', ... or null. */
  readonly displayType: string | null;
  /** `tax_ids` mapped to their `l10n_cl_sii_code` (null when unset). */
  readonly taxSiiCodes: readonly (number | null)[];
  readonly balance: number;
  readonly amountCurrency: number;
}

/** An invoice line with a negative subtotal (a global discount). */
export interface ClGlobalDiscountLine {
  readonly name: string | null;
  readonly priceSubtotal: number;
  readonly balance: number;
  /** `tax_ids` ids, returned untouched. */
  readonly taxIds: readonly number[];
}

export interface ClMoveAmountsInput {
  readonly moveType: string;
  readonly amountTotal: number;
  readonly amountTotalSigned: number;
  /** `self.currency_id`. */
  readonly currency: ClCurrencyInfo;
  /** `self.company_id.currency_id`. */
  readonly companyCurrency: ClCurrencyInfo;
  /** `l10n_latam_document_type_id._is_doc_type_export()`. */
  readonly documentTypeIsExport: boolean;
  readonly lines: readonly ClAmountLine[];
  /** `invoice_line_ids` filtered on `price_subtotal < 0`. */
  readonly globalDiscountLines: readonly ClGlobalDiscountLine[];
  /**
   * `_l10n_cl_normalize_currency_name`, which is not defined anywhere in the
   * pinned l10n_cl source (it lives in an addon outside this tree). Identity
   * by default; the gap is recorded in docs/diff/l10n-cl.md.
   */
  readonly normalizeCurrencyName?: (name: string) => string;
}

/** The second-currency block of the returned values. */
export interface ClSecondCurrencyAmounts {
  readonly subtotalAmountTaxable: number;
  readonly subtotalAmountExempt: number;
  readonly vatAmount: number;
  readonly totalAmount: number;
  readonly roundCurrency: number;
  readonly name: string;
  /** `round(amount_total_signed / amount_total, 4)` or 1. */
  readonly rate: number;
}

export interface ClGlobalDiscountAmount {
  readonly name: string | null;
  readonly globalDiscountMainValue: number;
  /** False when it equals the main value (Odoo returns False, not the number). */
  readonly globalDiscountSecondValue: number | false;
  readonly taxIds: readonly number[];
}

/**
 * The values of _l10n_cl_get_amounts (account_move.py:190-259). Field names
 * are the camelCase of the Odoo dict keys: main_currency, vat_amount,
 * subtotal_amount_taxable, subtotal_amount_exempt, total_amount,
 * main_currency_round, main_currency_name, second_currency,
 * global_discounts, vat_percent.
 */
export interface ClMoveAmountsValues {
  readonly mainCurrency: ClCurrencyInfo;
  readonly vatAmount: number;
  readonly subtotalAmountTaxable: number;
  readonly subtotalAmountExempt: number;
  readonly totalAmount: number;
  readonly mainCurrencyRound: number;
  readonly mainCurrencyName: string | false;
  readonly secondCurrency?: ClSecondCurrencyAmounts;
  readonly globalDiscounts: readonly ClGlobalDiscountAmount[];
  readonly vatPercent: string | false;
}

export function moveAmounts(input: ClMoveAmountsInput): ClMoveAmountsValues {
  const exportDocument = input.documentTypeIsExport;
  const normalize = input.normalizeCurrencyName ?? ((name: string) => name);
  const mainCurrency = exportDocument ? input.currency : input.companyCurrency;
  const signMain = input.moveType === 'out_invoice' ? -1 : 1;
  const roundMain = exportDocument ? input.currency : input.companyCurrency;
  const roundOther = exportDocument ? input.companyCurrency : input.currency;
  const totalAmountMain = exportDocument
    ? roundCurrency(input.amountTotal, roundMain.rounding)
    : roundCurrency(Math.abs(input.amountTotalSigned), roundMain.rounding);
  // Odoo compares the currency recordsets; the port has no ids, so it
  // compares names, which are unique in the base currency data.
  const otherCurrency = input.currency.name !== input.companyCurrency.name;

  let vatAmount = 0;
  let subtotalAmountTaxable = 0;
  let subtotalAmountExempt = 0;
  let vatPercent = 0;
  const secondCurrency: {
    subtotalAmountTaxable: number;
    subtotalAmountExempt: number;
    vatAmount: number;
    totalAmount: number;
    roundCurrency: number;
    name: string;
    rate: number;
  } | null = otherCurrency
    ? {
        subtotalAmountTaxable: 0,
        subtotalAmountExempt: 0,
        vatAmount: 0,
        totalAmount: exportDocument
          ? roundCurrency(Math.abs(input.amountTotalSigned), roundOther.rounding)
          : roundCurrency(input.amountTotal, roundOther.rounding),
        roundCurrency: roundOther.decimalPlaces,
        name: normalize(roundOther.name),
        rate:
          input.amountTotal !== 0
            ? pythonRound(Math.abs(input.amountTotalSigned) / input.amountTotal, 4)
            : 1,
      }
    : null;

  for (const line of input.lines) {
    const mainValue = (exportDocument ? line.amountCurrency : line.balance) * signMain;
    const otherValue = (exportDocument ? line.balance : line.amountCurrency) * signMain;
    if (line.taxLine !== null && line.taxLine.siiCode === 14) {
      vatAmount += mainValue;
      if (secondCurrency) secondCurrency.vatAmount += otherValue;
      vatPercent = Math.max(vatPercent, line.taxLine.amount);
    }
    if (line.displayType === 'product') {
      if (line.taxSiiCodes.some((code) => code === 14)) {
        subtotalAmountTaxable += mainValue;
        if (secondCurrency) secondCurrency.subtotalAmountTaxable += otherValue;
      } else if (line.taxSiiCodes.length === 0) {
        subtotalAmountExempt += mainValue;
        if (secondCurrency) secondCurrency.subtotalAmountExempt += otherValue;
      }
    }
  }

  const globalDiscounts: ClGlobalDiscountAmount[] = input.globalDiscountLines.map((discount) => {
    const mainValue =
      (!otherCurrency && !exportDocument) || (otherCurrency && exportDocument)
        ? roundCurrency(Math.abs(discount.priceSubtotal), roundMain.rounding)
        : roundCurrency(Math.abs(discount.balance), roundMain.rounding);
    const secondValue =
      otherCurrency && exportDocument
        ? roundCurrency(Math.abs(discount.balance), roundOther.rounding)
        : roundCurrency(Math.abs(discount.priceSubtotal), roundOther.rounding);
    return {
      name: discount.name,
      globalDiscountMainValue: mainValue,
      globalDiscountSecondValue: secondValue !== mainValue ? secondValue : false,
      taxIds: discount.taxIds,
    };
  });

  return {
    mainCurrency,
    vatAmount,
    subtotalAmountTaxable,
    subtotalAmountExempt,
    totalAmount: totalAmountMain,
    mainCurrencyRound: roundMain.decimalPlaces,
    mainCurrencyName: exportDocument ? normalize(roundMain.name) : false,
    ...(secondCurrency ? { secondCurrency } : {}),
    globalDiscounts,
    vatPercent: vatPercent > 0 ? floatRepr(vatPercent, 2) : false,
  };
}

/** One withholding row of _l10n_cl_get_withholdings. */
export interface ClWithholdingRow {
  readonly taxCode: number | null;
  readonly taxName: string | null;
  readonly taxBase: number;
  readonly taxPercent: number;
  readonly taxAmountCurrency: number;
  readonly taxAmount: number;
}

export interface ClWithholdingLine {
  /** `tax_group_id` as its xmlid, so the port stays DB-free. */
  readonly taxGroupXmlid: string | null;
  readonly taxLine: {
    readonly siiCode: number | null;
    readonly name: string | null;
    readonly amount: number;
  } | null;
  readonly amountCurrency: number;
  readonly balance: number;
}

export interface ClWithholdingInvoiceLine {
  readonly balance: number;
  readonly taxSiiCodes: readonly (number | null)[];
}

/**
 * `_l10n_cl_get_withholdings` (account_move.py:261-283): the "other taxes"
 * section, one row per line whose tax group is ILA or withholdings. The tax
 * base is the absolute sum of the invoice-line balances carrying the same SII
 * code, and both amounts are rounded with `self.currency_id`.
 */
export function getWithholdings(input: {
  readonly lines: readonly ClWithholdingLine[];
  readonly invoiceLines: readonly ClWithholdingInvoiceLine[];
  readonly currency: Pick<ClCurrencyInfo, 'rounding'>;
  /** The tax group xmlids Odoo resolves as tax_group_ila and tax_group_retenciones. */
  readonly taxGroupXmlids?: readonly string[];
}): readonly ClWithholdingRow[] {
  const groups = new Set(input.taxGroupXmlids ?? ['tax_group_ila', 'tax_group_retenciones']);
  const rows: ClWithholdingRow[] = [];
  for (const line of input.lines) {
    if (line.taxGroupXmlid === null || !groups.has(line.taxGroupXmlid)) continue;
    if (line.taxLine === null) {
      throw new Error('getWithholdings: a withholding tax line has no tax_line_id');
    }
    const code = line.taxLine.siiCode;
    // An unset SII code is null on both sides, like Odoo's False == False.
    const base = input.invoiceLines
      .filter((invoiceLine) => invoiceLine.taxSiiCodes.includes(code))
      .reduce((sum, invoiceLine) => sum + invoiceLine.balance, 0);
    rows.push({
      taxCode: code,
      taxName: line.taxLine.name,
      taxBase: Math.abs(base),
      taxPercent: Math.abs(line.taxLine.amount),
      taxAmountCurrency: roundCurrency(Math.abs(line.amountCurrency), input.currency.rounding),
      taxAmount: roundCurrency(Math.abs(line.balance), input.currency.rounding),
    });
  }
  return rows;
}
