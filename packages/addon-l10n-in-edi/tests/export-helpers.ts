import type {
  EdiInvoiceInput,
  EdiLine,
  EdiLineTaxDetails,
  EdiMove,
  EdiSellerBuyer,
  EdiTaxDetailEntry,
} from '@odoo/addon-l10n-in-edi';

import { itemProductA } from './expected';
import { makeLine, makeMove, makeSellerBuyer, makeTaxMap } from './fixtures';

// Ported from odoo-old/addons/l10n_in_edi/tests/test_edi_json.py
// (Odoo 20 @ 67611077d3ee), SEZ, export and reverse-charge vectors.

export function lineInput(options: {
  readonly line: EdiLine;
  readonly lineTax: EdiLineTaxDetails;
  readonly invoiceTax: readonly EdiTaxDetailEntry[];
  readonly totals: { base: number; tax: number };
  readonly move?: Partial<EdiMove>;
  readonly sellerBuyer?: Partial<EdiSellerBuyer>;
}): EdiInvoiceInput {
  return {
    move: makeMove(options.move),
    sellerBuyer: makeSellerBuyer(options.sellerBuyer),
    taxDetails: {
      baseAmount: options.totals.base,
      baseAmountCurrency: options.totals.base,
      taxAmount: options.totals.tax,
      taxAmountCurrency: options.totals.tax,
      taxDetails: makeTaxMap(options.invoiceTax),
      taxDetailsPerRecord: new Map([[options.line, options.lineTax]]),
    },
    invoiceLines: [options.line],
    roundingBalances: [],
  };
}

export { makeLineTaxDetails, makeTaxEntry } from './fixtures';

export const igstItem = {
  ...itemProductA,
  Discount: 0.0,
  AssAmt: 1000.0,
  GstRt: 18.0,
  IgstAmt: 180.0,
  CgstAmt: 0.0,
  SgstAmt: 0.0,
  CesRt: 0.0,
  CesAmt: 0.0,
  CesNonAdvlAmt: 0.0,
  TotItemVal: 1180.0,
};

export function productALine(): EdiLine {
  return makeLine({ label: 'product_a', balance: -1000, priceSubtotal: 1000 });
}
