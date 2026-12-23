// Pure header node values for PoS consolidated MyInvois invoices.
// Source: odoo-old/addons/l10n_my_edi_pos/models/account_edi_xml_ubl_my.py
// The XML serializer is the caller's; this returns the same plain values.

import { exchangeRateValues, issueTimestamp } from '@odoo/addon-l10n-my-edi';

export interface ConsolidatedHeaderBaseLine {
  readonly taxDetails: {
    readonly rawTotalIncluded: number;
    readonly rawTotalIncludedCurrency: number;
  };
}

export interface ConsolidatedHeaderNode {
  readonly 'cbc:UBLVersionID': null;
  readonly 'cbc:ID': { readonly _text: string };
  readonly 'cbc:IssueDate': { readonly _text: string };
  readonly 'cbc:IssueTime': { readonly _text: string };
  readonly 'cbc:DueDate': null;
  readonly 'cbc:InvoiceTypeCode': {
    readonly _text: '01';
    readonly listVersionID: '1.1';
  };
  readonly 'cbc:DocumentCurrencyCode': { readonly _text: string };
  readonly 'cac:OrderReference': null;
  readonly 'cac:AdditionalDocumentReference': {
    readonly 'cbc:ID': { readonly _text: string | null };
  };
  readonly 'cac:TaxExchangeRate'?: {
    readonly 'cbc:SourceCurrencyCode': { readonly _text: string };
    readonly 'cbc:TargetCurrencyCode': { readonly _text: 'MYR' };
    readonly 'cbc:CalculationRate': { readonly _text: number };
  };
}

/**
 * `_add_consolidated_invoice_header_nodes` (account_edi_xml_ubl_my.py:226-259):
 * the document name, the current UTC date and time, the '01' invoice type
 * (version 1.1), the currency, the customs form reference and, for a
 * non-MYR currency, the exchange rate recomputed from the base-line totals
 * (rounded with the MYR currency precision).
 */
export function consolidatedHeaderNodes(input: {
  readonly documentName: string;
  readonly now: Date;
  readonly currencyName: string;
  readonly exportCustomFormReference?: string | null;
  readonly baseLines: readonly ConsolidatedHeaderBaseLine[];
  readonly myrRounding: number;
}): ConsolidatedHeaderNode {
  const { issueDate, issueTime } = issueTimestamp(input.now);
  const node: ConsolidatedHeaderNode = {
    'cbc:UBLVersionID': null,
    'cbc:ID': { _text: input.documentName },
    'cbc:IssueDate': { _text: issueDate },
    'cbc:IssueTime': { _text: issueTime },
    'cbc:DueDate': null,
    'cbc:InvoiceTypeCode': { _text: '01', listVersionID: '1.1' },
    'cbc:DocumentCurrencyCode': { _text: input.currencyName },
    'cac:OrderReference': null,
    'cac:AdditionalDocumentReference': {
      'cbc:ID': { _text: input.exportCustomFormReference ?? null },
    },
  };

  const totalAmountInCompanyCurrency = input.baseLines.reduce(
    (sum, baseLine) => sum + baseLine.taxDetails.rawTotalIncluded,
    0,
  );
  const totalAmountInCurrency = input.baseLines.reduce(
    (sum, baseLine) => sum + baseLine.taxDetails.rawTotalIncludedCurrency,
    0,
  );
  const exchangeRate = exchangeRateValues({
    currencyName: input.currencyName,
    totalCompanyCurrency: totalAmountInCompanyCurrency,
    totalCurrency: totalAmountInCurrency,
    myrRounding: input.myrRounding,
  });
  if (exchangeRate) {
    return {
      ...node,
      'cac:TaxExchangeRate': {
        'cbc:SourceCurrencyCode': { _text: exchangeRate.sourceCurrencyCode },
        'cbc:TargetCurrencyCode': { _text: 'MYR' },
        'cbc:CalculationRate': { _text: exchangeRate.calculationRate },
      },
    };
  }
  return node;
}
