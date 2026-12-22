// Port of the ETA invoice JSON builder.
//
// Source: odoo-old/addons/l10n_eg_edi_eta/models/account_move.py:495-582.
// The ORM preparation of base lines (account_move.py:1681-1706) is reduced to
// the plain input fields below; the tax computation itself is pkg-tax's port
// of account.tax.

import {
  aggregateBaseLines,
  computeBaseLinesTaxDetails,
  type BaseLineInput,
  type CompanyInput,
} from '@odoo/pkg-tax';

import { etaDocumentType, isEtaExport } from './document';
import {
  etaGlobalGroupingFunction,
  etaTotalGroupingFunction,
  prepareEtaInvoiceLinesData,
  type EtaInvoiceLine,
  type EtaInvoiceLineData,
} from './invoice-lines';
import { prepareEtaAddressData, type EtaAddressData, type EtaAddressPartner } from './partner';
import { ediRound } from './rounding';
import type { WeightUom } from './uom';

export interface EtaInvoiceInput {
  /** `move.name`, the ETA internal id. */
  readonly name: string;
  readonly invoiceDate: Date;
  readonly deliveryDate?: Date | null;
  /** `move.ref`. */
  readonly ref?: string | null;
  /** `move.invoice_origin`. */
  readonly invoiceOrigin?: string | null;
  readonly moveType: string;
  readonly isDebitNote?: boolean;
  /** The origin move of an export credit/debit note, with its ETA UUID. */
  readonly origin?: { readonly uuid: string | null } | null;
  readonly partner: EtaAddressPartner;
  /** `journal_id.l10n_eg_branch_id`. */
  readonly branch: EtaAddressPartner;
  /** `journal_id.l10n_eg_branch_identifier`. */
  readonly branchIdentifier?: string | null;
  /** `journal_id.l10n_eg_activity_type_id.code`. */
  readonly activityCode: string;
  readonly isDemo?: boolean;
  readonly lines: readonly EtaInvoiceLine[];
  readonly company: CompanyInput;
  readonly currencyName: string;
  readonly companyCurrencyName: string;
  readonly weightUom: WeightUom;
  /** `_l10n_eg_edi_exchange_currency_rate()`. */
  readonly currencyExchangeRate: number;
}

export interface EtaTaxTotal {
  readonly taxType: string;
  readonly amount: number;
}

/** The `request` half of the ETA JSON document; key order follows Odoo's dict. */
export interface EtaInvoice {
  issuer: EtaAddressData;
  receiver: EtaAddressData;
  documentType: string;
  documentTypeVersion: string;
  dateTimeIssued: string;
  taxpayerActivityCode: string;
  internalID: string;
  invoiceLines: EtaInvoiceLineData[];
  taxTotals: EtaTaxTotal[];
  totalDiscountAmount: number;
  totalSalesAmount: number;
  netAmount: number;
  totalAmount: number;
  extraDiscountAmount: number;
  totalItemsDiscountAmount: number;
  purchaseOrderReference?: string;
  salesOrderReference?: string;
  references?: (string | null)[];
  serviceDeliveryDate?: string;
  signatures?: { i: string }[];
}

const pad = (value: number, length = 2): string => String(value).padStart(length, '0');

/** `date.strftime('%Y-%m-%dT%H:%M:%SZ')`, read in UTC. */
export function formatEtaDateTime(date: Date): string {
  return (
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}Z`
  );
}

/** `date.strftime('%Y-%m-%d')`, read in UTC. */
export function formatEtaDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function toBaseLine(line: EtaInvoiceLine): BaseLineInput {
  return {
    id: line.id,
    priceUnit: line.priceUnit,
    quantity: line.quantity,
    discount: line.discount,
    taxes: line.taxes,
    currency: line.currency,
    rate: line.rate,
    isRefund: line.isRefund,
  };
}

/**
 * `_generate_l10n_eg_edi_json` (account_move.py:495-582): tax details per
 * line, ETA lines with their taxable items, the document tax totals and the
 * header fields. `is_demo` appends Odoo's dummy signature `[{'i': 'i'}]`.
 */
export function buildEtaInvoice(input: EtaInvoiceInput): EtaInvoice {
  const baseLines = input.lines.map(toBaseLine);
  const baseLinesWithDetails = computeBaseLinesTaxDetails(baseLines, input.company);
  const preparedLines = input.lines.map((line, index) => ({
    line,
    baseLine: baseLinesWithDetails[index]!,
  }));
  const isExport = isEtaExport(input.partner.commercialCountryCode ?? input.partner.countryCode);
  const { lines, totals } = prepareEtaInvoiceLinesData(preparedLines, {
    isExport,
    currencyName: input.currencyName,
    companyCurrencyName: input.companyCurrencyName,
    weightUom: input.weightUom,
    currencyExchangeRate: input.currencyExchangeRate,
  });

  const totalAggregate = aggregateBaseLines(baseLinesWithDetails, etaTotalGroupingFunction);
  let netAmount = 0.0;
  let totalAmount = 0.0;
  for (const values of totalAggregate.values()) {
    netAmount += values.baseAmount;
    totalAmount += values.baseAmount + values.taxAmount;
  }

  const globalAggregate = aggregateBaseLines(baseLinesWithDetails, etaGlobalGroupingFunction);
  const taxTotals: EtaTaxTotal[] = [];
  for (const values of globalAggregate.values()) {
    const groupingKey = values.groupingKey as { taxType: string } | null;
    if (!groupingKey) continue;
    taxTotals.push({ taxType: groupingKey.taxType, amount: ediRound(Math.abs(values.taxAmount)) });
  }

  const documentType = etaDocumentType({
    moveType: input.moveType,
    isDebitNote: input.isDebitNote,
    isExport,
  });
  const invoice: EtaInvoice = {
    issuer: prepareEtaAddressData(input.branch, {
      issuer: true,
      branchIdentifier: input.branchIdentifier,
    }),
    receiver: prepareEtaAddressData(input.partner),
    documentType,
    documentTypeVersion: '1.0',
    dateTimeIssued: formatEtaDateTime(input.invoiceDate),
    taxpayerActivityCode: input.activityCode,
    internalID: input.name,
    invoiceLines: lines,
    taxTotals,
    totalDiscountAmount: ediRound(totals.discountTotal),
    totalSalesAmount: ediRound(totals.totalPriceSubtotalBeforeDiscount),
    netAmount: ediRound(netAmount),
    totalAmount: ediRound(totalAmount),
    extraDiscountAmount: 0.0,
    totalItemsDiscountAmount: 0.0,
  };
  if (input.ref) invoice.purchaseOrderReference = input.ref;
  if (input.invoiceOrigin) invoice.salesOrderReference = input.invoiceOrigin;
  if ((documentType === 'ec' || documentType === 'ed') && input.origin) {
    invoice.references = [input.origin.uuid];
  }
  if (['i', 'ei', 'ec', 'ed'].includes(documentType) && input.deliveryDate) {
    invoice.serviceDeliveryDate = formatEtaDate(input.deliveryDate);
  }
  if (input.isDemo) invoice.signatures = [{ i: 'i' }];
  return invoice;
}
