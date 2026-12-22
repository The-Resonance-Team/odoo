// Pure port of `_l10n_hu_edi_get_invoice_values` of Odoo 20 l10n_hu_edi
// (odoo-old/addons/l10n_hu_edi/models/account_move.py:822-1022).

import { floatCompare, floatIsZero, floatRound } from '@odoo/pkg-currency/float-round';

import { currencyRound, currencyRounding, groupByConsecutive } from './format';
import type {
  HuInvoiceLineValues,
  HuInvoiceValues,
  HuTaxSummaryValues,
  HuXmlInvoice,
  HuXmlTax,
} from './invoice-xml-types';
import { formatBankAccountNumber, partnerVatData } from './vat';

const INBOUND_MOVE_TYPES = ['out_invoice', 'in_refund', 'out_receipt'];

/** account_move.py `is_inbound` (get_inbound_types): out_invoice, in_refund, out_receipt. */
export function isInboundMoveType(moveType: string): boolean {
  return INBOUND_MOVE_TYPES.includes(moveType);
}

function taxKey(tax: HuXmlTax | null | undefined): string | HuXmlTax | null {
  if (!tax) return null;
  return tax.id === undefined ? tax : `id:${tax.id}`;
}

function isZero(currency: HuXmlInvoice['currency'], value: number): boolean {
  return floatIsZero(value, { precisionRounding: currencyRounding(currency) });
}

/**
 * _l10n_hu_edi_get_invoice_values (account_move.py:822-1022): all values the
 * NAV invoice template receives, including line amounts, the per-VAT-rate
 * summary and the invoice totals in the invoice currency and HUF.
 */
export function buildHuInvoiceValues(invoice: HuXmlInvoice): HuInvoiceValues {
  const supplier = invoice.company.partner;
  const customer = invoice.partner;
  const euCountryCodes = invoice.euCountryCodes ?? [];
  const supplierBank =
    invoice.partnerBank && invoice.moveType === 'out_invoice'
      ? invoice.partnerBank
      : supplier.bankAccounts?.[0];
  const customerBank =
    invoice.partnerBank && invoice.moveType === 'out_refund'
      ? invoice.partnerBank
      : customer.bankAccounts?.[0];

  const huf = invoice.hufCurrency;
  const currency = invoice.currency;
  const rate = invoice.exchangeRate;
  const baseInvoice = invoice.baseInvoice ?? null;
  const sign = isInboundMoveType(invoice.moveType) ? 1 : -1;
  const chainIndex = invoice.chainIndex ?? 0;

  const previousLineCount = (invoice.previousChainInvoices ?? [])
    .filter((previous) => previous.chainIndex && previous.chainIndex < chainIndex)
    .reduce((count, previous) => count + previous.lineCount, 0);
  const firstLineNumber = previousLineCount + 1;

  const sortedLines = [...invoice.lines].sort((left, right) =>
    left.displayType < right.displayType ? -1 : left.displayType > right.displayType ? 1 : 0,
  );

  const linesValues: HuInvoiceLineValues[] = [];
  for (const [index, line] of sortedLines.entries()) {
    const lineNumber = firstLineNumber + index;
    const values: Record<string, unknown> = {
      line,
      lineNumber: lineNumber - firstLineNumber + 1,
      lineNumberReference: baseInvoice ? lineNumber : false,
      lineExpressionIndicator: Boolean(line.productId && line.uomId),
      lineNatureIndicator: !line.productId
        ? 'OTHER'
        : line.productType === 'service'
          ? 'SERVICE'
          : 'PRODUCT',
      lineDescription: (line.label ?? '').replaceAll('\n', ' '),
    };

    if (line.isDownpayment) {
      values.advanceIndicator = true;
      if (!invoice.isDownpayment && line.advancePayment) {
        values.advanceOriginalInvoice = line.advancePayment.originalInvoice;
        values.advancePaymentDate = line.advancePayment.paymentDate;
        values.advanceExchangeRate = line.advancePayment.exchangeRate;
      }
    }

    if (line.displayType === 'product') {
      const tax = line.tax ?? null;
      const vatPercentage = floatRound((tax?.amount ?? 0) / 100, { precisionDigits: 4 });
      const unitPriceSigned =
        floatIsZero(line.quantity, { precisionDigits: 2 }) ||
        floatCompare(line.discount, 100.0, { precisionDigits: 2 }) === 0
          ? 0
          : (sign * line.priceSubtotal) / (1 - line.discount / 100) / line.quantity;
      const priceNetSigned = currencyRound(
        currency,
        unitPriceSigned * line.quantity * (1 - line.discount / 100),
      );
      const discountValueSigned = currencyRound(
        currency,
        unitPriceSigned * line.quantity - priceNetSigned,
      );
      const priceTotalSigned = sign * line.priceTotal;
      const vatAmountSigned = currencyRound(currency, priceTotalSigned - priceNetSigned);

      Object.assign(values, {
        vatTax: tax,
        vatPercentage,
        quantity: line.quantity,
        unitPrice: unitPriceSigned,
        unitPriceHUF: currencyRound(huf, unitPriceSigned * rate),
        discountValue: discountValueSigned,
        discountRate: line.discount / 100,
        lineNetAmount: priceNetSigned,
        lineNetAmountHUF: currencyRound(huf, priceNetSigned * rate),
        lineVatData: !isZero(currency, vatAmountSigned),
        lineVatAmount: vatAmountSigned,
        lineVatAmountHUF: currencyRound(huf, vatAmountSigned * rate),
        lineGrossAmountNormal: priceTotalSigned,
        lineGrossAmountNormalHUF: currencyRound(huf, priceTotalSigned * rate),
      });
    } else if (line.displayType === 'rounding') {
      const atkTax = invoice.atkTax;
      if (!atkTax) {
        throw new Error(
          'Please create a sales tax with type ATK (outside the scope of the VAT Act).',
        );
      }
      const amountHuf = invoice.company.currencyIsHuf
        ? line.balance
        : currencyRound(huf, line.amountCurrency * rate);
      Object.assign(values, {
        vatTax: atkTax,
        vatPercentage: floatRound(atkTax.amount / 100, { precisionDigits: 4 }),
        quantity: 1.0,
        unitPrice: -line.amountCurrency,
        unitPriceHUF: -amountHuf,
        lineNetAmount: -line.amountCurrency,
        lineNetAmountHUF: -amountHuf,
        lineVatData: false,
        lineGrossAmountNormal: -line.amountCurrency,
        lineGrossAmountNormalHUF: -amountHuf,
      });
    }

    values.lineDescription = (values.lineDescription as string) || line.productDisplayName || '';
    linesValues.push(values as unknown as HuInvoiceLineValues);
  }

  const isCompanyHuf = invoice.company.currencyIsHuf;
  const taxAmounts = new Map<
    string | HuXmlTax,
    { vatRateVatAmount: number; vatRateVatAmountHUF: number }
  >();
  for (const taxLine of invoice.taxLines) {
    if (!taxLine.tax.taxType) continue;
    taxAmounts.set(taxKey(taxLine.tax) as string | HuXmlTax, {
      vatRateVatAmount: -taxLine.amountCurrency,
      vatRateVatAmountHUF: isCompanyHuf
        ? -taxLine.balance
        : currencyRound(huf, -taxLine.amountCurrency * rate),
    });
  }

  const taxSummary: HuTaxSummaryValues[] = groupByConsecutive(linesValues, (values) =>
    taxKey(values.vatTax),
  ).map(([key, group]) => {
    const vatTax = group[0]?.vatTax ?? null;
    const amounts = key === null ? undefined : taxAmounts.get(key);
    return {
      vatTax,
      vatPercentage: floatRound((vatTax?.amount ?? 0) / 100, { precisionDigits: 4 }),
      vatRateNetAmount: currencyRound(
        currency,
        group.reduce((sum, values) => sum + (values.lineNetAmount ?? 0), 0),
      ),
      vatRateNetAmountHUF: currencyRound(
        huf,
        group.reduce((sum, values) => sum + (values.lineNetAmountHUF ?? 0), 0),
      ),
      vatRateVatAmount: amounts?.vatRateVatAmount ?? 0.0,
      vatRateVatAmountHUF: amounts?.vatRateVatAmountHUF ?? 0.0,
    };
  });

  const totalVat = currencyRound(
    currency,
    taxSummary.reduce((sum, values) => sum + values.vatRateVatAmount, 0),
  );
  const totalVatHuf = currencyRound(
    huf,
    taxSummary.reduce((sum, values) => sum + values.vatRateVatAmountHUF, 0),
  );
  const totalGross = invoice.amountTotalInCurrencySigned;
  const totalGrossHuf = isCompanyHuf
    ? invoice.amountTotalSigned
    : currencyRound(huf, invoice.amountTotalInCurrencySigned * rate);
  const totalNet = currencyRound(currency, totalGross - totalVat);
  const totalNetHuf = currencyRound(huf, totalGrossHuf - totalVatHuf);

  return {
    invoice,
    invoiceIssueDate: invoice.invoiceDate,
    completenessIndicator: false,
    modifyWithoutMaster: false,
    baseInvoice,
    supplier,
    supplierVatData: partnerVatData(supplier, {
      forceVat: invoice.foreignVat,
      euCountryCodes,
    }),
    supplierBankAccountNumber: formatBankAccountNumber(supplierBank),
    individualExemption: invoice.company.taxRegime === 'ie',
    customer,
    customerVatStatus: !customer.isCompany
      ? 'PRIVATE_PERSON'
      : customer.countryCode === 'HU'
        ? 'DOMESTIC'
        : 'OTHER',
    customerVatData: customer.isCompany ? partnerVatData(customer, { euCountryCodes }) : undefined,
    customerBankAccountNumber: formatBankAccountNumber(customerBank),
    smallBusinessIndicator: invoice.company.taxRegime === 'sb',
    exchangeRate: rate,
    cashAccountingIndicator: invoice.company.taxRegime === 'ca',
    mergedItemIndicator: false,
    linesValues,
    taxSummary,
    invoiceNetAmount: totalNet,
    invoiceNetAmountHUF: totalNetHuf,
    invoiceVatAmount: totalVat,
    invoiceVatAmountHUF: totalVatHuf,
    invoiceGrossAmount: totalGross,
    invoiceGrossAmountHUF: totalGrossHuf,
  };
}
