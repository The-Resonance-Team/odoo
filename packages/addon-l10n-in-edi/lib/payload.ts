// Pure port of the e-invoice JSON payload builder.
// Source: odoo-old/addons/l10n_in_edi/models/account_move.py:629-759
// (Odoo 20 @ 67611077d3ee).
import { documentDateString } from './dates';
import { getDocumentType, getSupplyType, isInboundMoveType, statesAreEqual } from './document';
import { getLineDetails, isGlobalDiscount } from './lines';
import { manageNegativeLines } from './negative-lines';
import { getEdiPartnerDetails } from './partners';
import { roundValue } from './rounding';
import { codeNumber, getTaxDetailsByLineCode } from './tax-details';
import type {
  EdiInvoiceJson,
  EdiLine,
  EdiLineTaxDetails,
  EdiMove,
  EdiSellerBuyer,
  EdiTaxDetails,
} from './types';

export interface EdiInvoiceInput {
  readonly move: EdiMove;
  /** `_get_l10n_in_seller_buyer_party()` */
  readonly sellerBuyer: EdiSellerBuyer;
  /** `_l10n_in_prepare_tax_details()` */
  readonly taxDetails: EdiTaxDetails;
  /** `invoice_line_ids` in record order */
  readonly invoiceLines: readonly EdiLine[];
  /** `balance` of every `line_ids` line with display_type 'rounding' */
  readonly roundingBalances: readonly number[];
  /** `currency_id.rounding`; Odoo's default is 0.01. */
  readonly currencyRounding?: number;
  /** Chatter hook: Odoo posts a message when negative lines are rewritten. */
  readonly onMessage?: (message: string) => void;
}

const EMPTY_LINE_TAX_DETAILS: EdiLineTaxDetails = { taxDetails: {}, taxAmount: 0 };

/**
 * `_l10n_in_edi_generate_invoice_json` (account_move.py:629-759): the full
 * e-invoice payload. The seller/dispatch, buyer/ship-to, tax and line values
 * are inputs; this function decides the document type, supply type, GST
 * flags, partner details, item list, totals, export details and the
 * negative-line redistribution.
 */
export function generateInvoiceJson(input: EdiInvoiceInput): EdiInvoiceJson {
  const { move, taxDetails, sellerBuyer } = input;
  const taxDetailsByCode = getTaxDetailsByLineCode(taxDetails.taxDetails);
  const isIntraState = statesAreEqual(move.l10nInState, move.companyState);
  const isOverseas = move.gstTreatment === 'overseas';
  const isPriceAdjustment = move.adjustmentType === 'price_adjustment';
  const isInbound = isInboundMoveType(move.moveType);
  const sign = isInbound ? -1 : 1;
  const igstAmount = codeNumber(taxDetailsByCode, 'igst_amount');
  const hasIgstAmount = igstAmount !== 0;

  const lines: EdiLine[] = [];
  const globalDiscountLines: EdiLine[] = [];
  for (const line of input.invoiceLines) {
    if (line.displayType !== 'product') continue;
    if (isGlobalDiscount(line)) globalDiscountLines.push(line);
    else lines.push(line);
  }
  const roundingAmount = input.roundingBalances.reduce((sum, balance) => sum + balance, 0) * sign;
  const globalDiscountAmount =
    globalDiscountLines.reduce((sum, line) => sum + line.balance, 0) * -sign;

  const payload: EdiInvoiceJson = {
    Version: '1.1',
    TranDtls: {
      TaxSch: 'GST',
      SupTyp: getSupplyType(move.gstTreatment, hasIgstAmount),
      RegRev: taxDetailsByCode.is_reverse_charge ? 'Y' : 'N',
      IgstOnIntra:
        move.gstTreatment !== 'special_economic_zone' &&
        move.gstTreatment !== 'overseas' &&
        isIntraState &&
        hasIgstAmount
          ? 'Y'
          : 'N',
    },
    DocDtls: {
      Typ: getDocumentType(move),
      No: move.name,
      Dt: documentDateString(move.invoiceDate),
    },
    SellerDtls: getEdiPartnerDetails(sellerBuyer.sellerDetails),
    BuyerDtls: getEdiPartnerDetails(sellerBuyer.buyerDetails, {
      posState: move.l10nInState,
      isOverseas,
    }),
    ItemList: lines.map((line, index) =>
      getLineDetails({
        index: index + 1,
        line,
        lineTaxDetails: taxDetails.taxDetailsPerRecord.get(line) ?? EMPTY_LINE_TAX_DETAILS,
        isPriceAdjustment,
        isInbound,
      }),
    ),
    ValDtls: {
      AssVal: roundValue(taxDetails.baseAmount),
      CgstVal: roundValue(codeNumber(taxDetailsByCode, 'cgst_amount')),
      SgstVal: roundValue(codeNumber(taxDetailsByCode, 'sgst_amount')),
      IgstVal: roundValue(igstAmount),
      CesVal: roundValue(
        codeNumber(taxDetailsByCode, 'cess_amount') +
          codeNumber(taxDetailsByCode, 'cess_non_advol_amount'),
      ),
      StCesVal: roundValue(
        codeNumber(taxDetailsByCode, 'state_cess_amount') +
          codeNumber(taxDetailsByCode, 'state_cess_non_advol_amount'),
      ),
      Discount: roundValue(globalDiscountAmount),
      RndOffAmt: roundValue(roundingAmount),
      TotInvVal: roundValue(
        taxDetails.baseAmount + taxDetails.taxAmount + roundingAmount - globalDiscountAmount,
      ),
    },
  };

  if (move.currencyDiffers) {
    payload.ValDtls.TotInvValFc = roundValue(
      taxDetails.baseAmountCurrency + taxDetails.taxAmountCurrency,
    );
  }
  if (sellerBuyer.sellerDetails.id !== sellerBuyer.dispatchDetails.id) {
    payload.DispDtls = getEdiPartnerDetails(sellerBuyer.dispatchDetails, {
      setVat: false,
      setPhoneAndEmail: false,
    });
  }
  if (sellerBuyer.buyerDetails.id !== sellerBuyer.shipToDetails.id) {
    payload.ShipDtls = getEdiPartnerDetails(sellerBuyer.shipToDetails, { isOverseas });
  }
  if (isOverseas) {
    const expDtls: Record<string, string> = {
      RefClm: hasIgstAmount ? 'Y' : 'N',
      ForCur: move.currencyName,
      CntCode: sellerBuyer.buyerDetails.countryCode || '',
    };
    if (move.shippingBillNumber) expDtls.ShipBNo = move.shippingBillNumber;
    if (move.shippingBillDate) expDtls.ShipBDt = documentDateString(move.shippingBillDate) ?? '';
    if (move.shippingPortCode) expDtls.Port = move.shippingPortCode;
    payload.ExpDtls = expDtls;

    const baseAndTaxAmount = taxDetails.baseAmount + taxDetails.taxAmount;
    // For Export If with payment of Tax then we need to include Tax in Total Invoice Value
    if (payload.TranDtls.SupTyp === 'EXPWP' && payload.ValDtls.AssVal === baseAndTaxAmount) {
      const valDtls = payload.ValDtls;
      valDtls.TotInvVal = roundValue(
        valDtls.TotInvVal +
          valDtls.IgstVal +
          valDtls.CgstVal +
          valDtls.SgstVal +
          valDtls.CesVal +
          valDtls.StCesVal,
      );
      for (const line of payload.ItemList) {
        line.TotItemVal = roundValue(
          line.TotItemVal +
            line.IgstAmt +
            line.CgstAmt +
            line.SgstAmt +
            line.CesAmt +
            line.CesNonAdvlAmt +
            line.StateCesAmt +
            line.StateCesNonAdvlAmt,
        );
      }
    }
  }
  return manageNegativeLines(payload, {
    currencyRounding: input.currencyRounding ?? 0.01,
    onMessage: input.onMessage,
  });
}
