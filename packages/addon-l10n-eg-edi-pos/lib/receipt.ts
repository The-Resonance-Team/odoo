import { buildEtaBuyer, type EtaBuyer, type EtaBuyerInput } from './buyer';
import { buildEtaReceiptHeader, type EtaReceiptHeader, type EtaReceiptHeaderInput } from './header';
import { buildEtaItemData, type EtaItemDataResult, type EtaPosLine } from './items';
import { etaPaymentMethodCode } from './payment';
import { ediRound } from './rounding';

export interface EtaSellerAddress {
  readonly country: string;
  readonly governate: string;
  readonly regionCity: string;
  readonly street: string;
  readonly buildingNumber: string;
  readonly postalCode: string;
}

export interface EtaSeller {
  readonly rin: string;
  readonly companyTradeName: string;
  readonly branchCode: string;
  readonly branchAddress: EtaSellerAddress;
  readonly deviceSerialNumber: string;
  readonly activityCode: string;
}

/** The branch partner and journal values the seller block reads. */
export interface EtaSellerInput {
  readonly branchVat: string | null | undefined;
  readonly branchName: string | null | undefined;
  readonly branchIdentifier: string | null | undefined;
  readonly branchCountryCode: string | null | undefined;
  readonly branchStateName: string | null | undefined;
  readonly branchCity: string | null | undefined;
  readonly branchStreet: string | null | undefined;
  readonly branchBuildingNo: string | null | undefined;
  readonly branchZip: string | null | undefined;
  readonly deviceSerialNumber: string | null | undefined;
  readonly activityCode: string | null | undefined;
}

/**
 * The `seller` block of `_l10n_eg_edi_pos_build_receipt`
 * (l10n_eg_edi_pos/models/pos_order.py:177-191): the journal branch partner's
 * identity and address, the POS serial number and the activity code. Every
 * unset ORM value is the empty string in the payload.
 */
export function buildEtaSeller(input: EtaSellerInput): EtaSeller {
  return {
    rin: input.branchVat || '',
    companyTradeName: input.branchName || '',
    branchCode: input.branchIdentifier || '',
    branchAddress: {
      country: input.branchCountryCode || '',
      governate: input.branchStateName || '',
      regionCity: input.branchCity || '',
      street: input.branchStreet || '',
      buildingNumber: input.branchBuildingNo || '',
      postalCode: input.branchZip || '',
    },
    deviceSerialNumber: input.deviceSerialNumber || '',
    activityCode: input.activityCode || '',
  };
}

export interface EtaReceipt {
  readonly header: EtaReceiptHeader;
  readonly documentType: { readonly receiptType: 's' | 'r'; readonly typeVersion: '1.2' };
  readonly seller: EtaSeller;
  readonly buyer: EtaBuyer;
  readonly itemData: EtaItemDataResult['itemData'];
  readonly extraReceiptDiscountData: EtaItemDataResult['globalDiscounts'];
  readonly totalSales: number;
  readonly netAmount: number;
  readonly totalAmount: number;
  readonly taxTotals: EtaItemDataResult['taxTotals'];
  readonly paymentMethod: string;
  readonly totalCommercialDiscount: number;
}

export interface EtaReceiptInput {
  readonly header: EtaReceiptHeaderInput;
  readonly seller: EtaSellerInput;
  readonly buyer: EtaBuyerInput;
  readonly lines: readonly EtaPosLine[];
  /** `bool(self.refunded_order_id)`, which drives both the receipt type and the item routing. */
  readonly isRefund: boolean;
  /** Payment method codes in `payment_ids` order; the first one is used. */
  readonly paymentMethodCodes: readonly (string | null | undefined)[];
}

/**
 * `pos.order._l10n_eg_edi_pos_build_receipt`
 * (l10n_eg_edi_pos/models/pos_order.py:168-201): assembles the header, a
 * `receiptType` `r` for a refund and `s` for a sale with document type version
 * 1.2, the seller/buyer blocks, the item data and the receipt totals. The total
 * amount subtracts the global discounts; the tax totals keep first-seen order.
 * Key order follows the Odoo dict because the ETA uuid hashes the serialized
 * document.
 */
export function buildEtaReceipt(input: EtaReceiptInput): EtaReceipt {
  const items = buildEtaItemData(input.lines, input.isRefund);
  return {
    header: buildEtaReceiptHeader(input.header),
    documentType: { receiptType: input.isRefund ? 'r' : 's', typeVersion: '1.2' },
    seller: buildEtaSeller(input.seller),
    buyer: buildEtaBuyer(input.buyer),
    itemData: items.itemData,
    extraReceiptDiscountData: items.globalDiscounts,
    totalSales: ediRound(items.totals.totalSale),
    netAmount: ediRound(items.totals.totalNet),
    totalAmount: ediRound(items.totals.total - items.totals.totalExtraDiscount),
    taxTotals: items.taxTotals,
    paymentMethod: etaPaymentMethodCode(input.paymentMethodCodes),
    totalCommercialDiscount: ediRound(items.totals.totalDiscount),
  };
}

/**
 * `pos.order._l10n_eg_edi_pos_get_signatures`
 * (l10n_eg_edi_pos/models/pos_order.py:328-329): one placeholder signature,
 * sent beside the receipt.
 */
export function etaReceiptSignatures(): { signatureType: 'I'; value: '' }[] {
  return [{ signatureType: 'I', value: '' }];
}
