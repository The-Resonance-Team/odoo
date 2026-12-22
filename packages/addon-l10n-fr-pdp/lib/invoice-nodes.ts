// Pure Flow 10 invoice-node values of Odoo 20 l10n_fr_pdp.
// Source: odoo-old/addons/l10n_fr_pdp/models/pdp_flow_xml_builder.py:272-291,292-300,328-467,581-642
//
// Nodes are plain objects keyed by their XML tag; the XML writer is out of scope.

import { truncateEn16931ItemName } from '@odoo/addon-account-edi-ubl-cii';
import { floatIsZero, floatRound } from '@odoo/pkg-currency/float-round';

import type { CalendarDate } from './dates';
import { formatFlowDate } from './dates';
import type { TaxSummary } from './tax-summary';
import { mapCountryCodeForPpf } from './territories';

export type FlowNode = Record<string, unknown>;

/** _invoice_add_monetary_total (pdp_flow_xml_builder.py:451-467). */
export function getMonetaryTotalNode(input: {
  readonly amountUntaxed: number;
  readonly amountTaxSigned: number;
  readonly fixedTaxLineBalances: readonly number[];
  readonly fixedTaxLineAmountCurrencies: readonly number[];
  readonly usesForeignVat: boolean;
}): FlowNode {
  const fixedBalance = Math.abs(sum(input.fixedTaxLineBalances));
  const taxAmount = input.usesForeignVat ? 0 : Math.abs(input.amountTaxSigned) - fixedBalance;
  return {
    TaxExclusiveAmount: {
      _text: input.amountUntaxed + Math.abs(sum(input.fixedTaxLineAmountCurrencies)),
    },
    TaxAmount: {
      _text: floatRound(taxAmount, { precisionDigits: 2 }),
      CurrencyCode: 'EUR',
    },
  };
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export interface AllowanceChargeLine {
  readonly discount: number;
  readonly priceUnit: number;
  readonly quantity: number;
  /** Line VAT taxes (fixed taxes already filtered out). */
  readonly vatTaxes: readonly { readonly id: number; readonly amount: number }[];
}

/** _invoice_add_allowance_charges (pdp_flow_xml_builder.py:430-450). */
export function getAllowanceChargeNodes(input: {
  readonly lines: readonly AllowanceChargeLine[];
  readonly usesForeignVat: boolean;
  readonly getTaxCode: (tax: { readonly id: number; readonly amount: number } | null) => string;
}): FlowNode[] {
  const nodes: FlowNode[] = [];
  for (const line of input.lines) {
    if (!line.discount || !line.priceUnit || !line.quantity) {
      continue;
    }
    const baseAmount = line.priceUnit * line.quantity;
    const amount = floatRound(Math.abs(baseAmount * (line.discount / 100)), {
      precisionDigits: 2,
    });
    const taxes: readonly ({ readonly id: number; readonly amount: number } | null)[] = line
      .vatTaxes.length
      ? line.vatTaxes
      : [null];
    for (const tax of taxes) {
      const taxCode = input.getTaxCode(tax);
      nodes.push({
        Amount: { _text: amount },
        TaxCategoryCode: { _text: input.usesForeignVat ? 'S' : taxCode },
        TaxPercent: { _text: tax && !input.usesForeignVat ? tax.amount : 0 },
        ChargeIndicator: 'false',
      });
    }
  }
  return nodes;
}

export interface InvoicePeriod {
  readonly startDate: CalendarDate;
  readonly endDate: CalendarDate;
}

/** _get_line_invoice_period (pdp_flow_xml_builder.py:385-398). */
export function getLineInvoicePeriod(line: {
  readonly hasDeferredFields: boolean;
  readonly deferredStartDate?: CalendarDate | null;
  readonly deferredEndDate?: CalendarDate | null;
}): Partial<InvoicePeriod> {
  if (!line.hasDeferredFields || !line.deferredStartDate || !line.deferredEndDate) {
    return {};
  }
  return { startDate: line.deferredStartDate, endDate: line.deferredEndDate };
}

/** _invoice_add_invoice_period (pdp_flow_xml_builder.py:372-384). */
export function getInvoicePeriodNode(input: {
  readonly lines: readonly {
    readonly displayType: string | null;
    readonly hasDeferredFields: boolean;
    readonly deferredStartDate?: CalendarDate | null;
    readonly deferredEndDate?: CalendarDate | null;
  }[];
}): FlowNode | null {
  const periods = input.lines
    .filter((line) => line.displayType === 'product')
    .map((line) => getLineInvoicePeriod(line));
  if (!periods.length || !periods.every((period) => period.startDate && period.endDate)) {
    return null;
  }
  const startDates = periods.map((period) => period.startDate as string);
  const endDates = periods.map((period) => period.endDate as string);
  return {
    StartDate: { _text: formatFlowDate(startDates.reduce((a, b) => (a < b ? a : b))) },
    EndDate: { _text: formatFlowDate(endDates.reduce((a, b) => (a > b ? a : b))) },
  };
}

/** _invoice_add_notes (pdp_flow_xml_builder.py:292-300); html2plaintext is the caller's. */
export function getInvoiceNoteNode(narrationPlaintext: string | null | undefined): FlowNode | null {
  if (!narrationPlaintext) {
    return null;
  }
  return {
    Subject: { _text: 'AAB' },
    Content: { _text: [...narrationPlaintext.trim()].slice(0, 1024).join('') },
  };
}

/** _invoice_add_referenced_documents (pdp_flow_xml_builder.py:339-345). */
export function getReferencedDocumentNodes(
  documents: readonly { readonly name: string; readonly date: CalendarDate }[],
): FlowNode[] {
  return documents.map((document) => ({
    ID: { _text: document.name },
    IssueDate: { _text: formatFlowDate(document.date) },
  }));
}

/** _invoice_add_partner_vals (pdp_flow_xml_builder.py:346-371). */
export function getPartnerValsNode(input: {
  readonly countryCode: string | null | undefined;
  readonly flow10Identifier: { readonly scheme: string | null; readonly identifier: string | null };
  readonly vat: string | null | undefined;
}): FlowNode {
  const mappedCountryCode = mapCountryCodeForPpf(input.countryCode);
  const upperCountryCode = mappedCountryCode ? mappedCountryCode.toUpperCase() : mappedCountryCode;
  const partnerVat = input.vat ?? '';
  const node: FlowNode = {
    CompanyId: {
      _text: input.flow10Identifier.identifier ?? '',
      schemeId: input.flow10Identifier.scheme,
    },
  };
  if (partnerVat.length > 1) {
    node.TaxRegistrationId = { _text: partnerVat, qualifyingId: 'VAT' };
  }
  if (upperCountryCode) {
    node.PostalAddress = { CountryId: { _text: upperCountryCode } };
  }
  return node;
}

/** _invoice_add_delivery_vals (pdp_flow_xml_builder.py:399-415). */
export function getDeliveryNode(input: {
  readonly hasShippingPartner: boolean;
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly stateName?: string | null;
  readonly countryCode?: string | null;
  readonly date: CalendarDate;
}): FlowNode | null {
  if (!input.hasShippingPartner) {
    return null;
  }
  const countryCode = mapCountryCodeForPpf(input.countryCode);
  const location: FlowNode = {
    LineOne: { _text: input.street },
    ...(input.street2 ? { LineTwo: { _text: input.street2 } } : {}),
    CityName: { _text: input.city },
    PostalZone: { _text: input.zip },
    ...(input.stateName ? { CountrySubentity: { _text: input.stateName } } : {}),
    CountryId: { _text: countryCode ? countryCode.toUpperCase() : countryCode },
  };
  return { Date: { _text: formatFlowDate(input.date) }, Location: location };
}

export interface LineNodeInput {
  readonly quantity: number;
  readonly uomUneceCode: string;
  readonly hasSaleLineIdsField: boolean;
  readonly saleLineMoves: readonly {
    readonly name: string;
    readonly date: CalendarDate | null;
    readonly isCurrentMove: boolean;
    readonly state: string;
  }[];
  readonly today: CalendarDate;
  readonly period: Partial<InvoicePeriod>;
  readonly taxResultTaxes: readonly { readonly id: number; readonly amount: number }[];
  readonly fixedTaxIds: ReadonlySet<number>;
  readonly priceUnit: number;
  readonly discount: number;
  readonly displayName: string;
}

/** _invoice_add_lines (pdp_flow_xml_builder.py:581-642). */
export function getLineNode(input: LineNodeInput): FlowNode {
  const node: FlowNode = {
    BilledQuantity: { _text: input.quantity, UnitCode: input.uomUneceCode },
  };
  if (input.hasSaleLineIdsField) {
    const refs = input.saleLineMoves
      .filter((move) => !move.isCurrentMove && move.state === 'posted')
      .map((move) => ({ id: move.name, date: move.date }));
    if (refs.length) {
      const sorted = [...refs].sort((left, right) => {
        const leftDate = left.date ?? input.today;
        const rightDate = right.date ?? input.today;
        if (leftDate !== rightDate) return leftDate < rightDate ? -1 : 1;
        return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
      });
      node.ReferencedDocument = {
        ID: { _text: sorted[0].id },
        IssueDate: { _text: sorted[0].date ? formatFlowDate(sorted[0].date) : '' },
      };
    }
  }
  if (input.period.startDate && input.period.endDate) {
    node.InvoicePeriod = {
      StartDate: { _text: formatFlowDate(input.period.startDate) },
      EndDate: { _text: formatFlowDate(input.period.endDate) },
    };
  }
  const fixedCharges = input.taxResultTaxes
    .filter((tax) => input.fixedTaxIds.has(tax.id))
    .map((tax) => ({ Amount: { _text: Math.abs(tax.amount) }, ChargeIndicator: 'true' }));
  if (fixedCharges.length) {
    node.AllowanceCharge = fixedCharges;
  }
  const allowanceCharge = floatRound((input.priceUnit * input.discount) / 100, {
    precisionDigits: 6,
  });
  const allowanceChargeBase = floatRound(input.priceUnit, { precisionDigits: 6 });
  const price = floatRound(allowanceChargeBase - allowanceCharge, { precisionDigits: 6 });
  node.Price = {
    PriceAmount: { _text: price },
    ...(floatIsZero(allowanceCharge, { precisionDigits: 6 })
      ? {}
      : { AllowanceChargeAmount: { _text: allowanceCharge } }),
    AllowanceChargeBaseAmount: { _text: allowanceChargeBase },
  };
  node.Product = { Name: { _text: truncateEn16931ItemName(input.displayName) } };
  return node;
}

/** _invoice_add_tax_sub_total (pdp_flow_xml_builder.py:561-580). */
export function getTaxSubTotalNodes(input: {
  readonly taxSummary: TaxSummary;
  readonly usesForeignVat: boolean;
}): FlowNode[] {
  return input.taxSummary.subtotals.map((subtotal) => {
    const tax = subtotal.tax;
    return {
      TaxableAmount: { _text: floatRound(subtotal.taxableAmount, { precisionDigits: 2 }) },
      TaxAmount: {
        _text: input.usesForeignVat ? 0 : floatRound(subtotal.taxAmount, { precisionDigits: 2 }),
      },
      TaxCategory: {
        Code: { _text: subtotal.taxCategoryCode },
        Percent: { _text: tax && !input.usesForeignVat ? tax.amount : 0 },
        ...(subtotal.exemptionReason || subtotal.exemptionCode
          ? {
              TaxExemptionReason: { _text: subtotal.exemptionReason },
              TaxExemptionReasonCode: { _text: subtotal.exemptionCode },
            }
          : {}),
      },
    };
  });
}
