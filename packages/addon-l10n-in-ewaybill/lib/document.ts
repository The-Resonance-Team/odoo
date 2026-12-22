// Pure port of the account.move / l10n_in document decisions that
// l10n_in_ewaybill inherits.
// Sources: odoo-old/addons/account/models/account_move.py:7404-7422,
// odoo-old/addons/l10n_in/models/account_invoice.py:549-557 and
// odoo-old/addons/l10n_in_ewaybill/models/l10n_in_ewaybill.py:155-190,
// 220-251,422-427 (Odoo 20 @ 67611077d3ee).
import type { EwaybillMove, EwaybillPartner } from './types';

/** `account.move.get_inbound_types` (account_move.py:7411-7412). */
const INBOUND_TYPES: readonly string[] = ['out_invoice', 'in_refund', 'out_receipt'];
/** `account.move.get_outbound_types` (account_move.py:7418-7419). */
const OUTBOUND_TYPES: readonly string[] = ['in_invoice', 'out_refund', 'in_receipt'];
/** `account.move.get_purchase_types` (account_move.py:7404-7405). */
const PURCHASE_TYPES: readonly string[] = ['in_invoice', 'in_refund'];
const RECEIPT_TYPES: readonly string[] = ['in_receipt'];

/** `account.move.is_inbound()` (account_move.py:7414-7415). */
export function isInboundMoveType(moveType: string, includeReceipts = true): boolean {
  return (
    includeReceipts ? INBOUND_TYPES : INBOUND_TYPES.filter((type) => type !== 'out_receipt')
  ).includes(moveType);
}

/** `account.move.is_outbound()` (account_move.py:7421-7422). */
export function isOutboundMoveType(moveType: string, includeReceipts = true): boolean {
  return (
    includeReceipts ? OUTBOUND_TYPES : OUTBOUND_TYPES.filter((type) => type !== 'in_receipt')
  ).includes(moveType);
}

/** `account.move.is_purchase_document(include_receipts)` (account_move.py:7407-7408). */
export function isPurchaseDocumentType(moveType: string, includeReceipts = false): boolean {
  return PURCHASE_TYPES.includes(moveType) || (includeReceipts && RECEIPT_TYPES.includes(moveType));
}

/**
 * `_is_incoming` (l10n_in_ewaybill.py:187-190) returns `move.is_outbound()`:
 * a vendor bill or refund brings goods in.
 */
export function isIncoming(move: Pick<EwaybillMove, 'moveType'>): boolean {
  return isOutboundMoveType(move.moveType);
}

/** `_compute_supply_type` (l10n_in_ewaybill.py:220-223): 'I' when incoming, else 'O'. */
export function supplyType(move: Pick<EwaybillMove, 'moveType'>): 'I' | 'O' {
  return isIncoming(move) ? 'I' : 'O';
}

export interface EwaybillDocumentDetails {
  readonly documentNumber: string | null;
  readonly documentDate: string | null;
}

/**
 * `_get_ewaybill_document_details` (l10n_in_ewaybill.py:155-166): purchase
 * documents use `ref` (falling back to `name`), other documents `name`; the
 * date is `move.date`.
 */
export function getDocumentDetails(
  move: Pick<EwaybillMove, 'moveType' | 'ref' | 'name' | 'date'>,
): EwaybillDocumentDetails {
  return {
    documentNumber: isPurchaseDocumentType(move.moveType, true) ? move.ref || move.name : move.name,
    documentDate: move.date,
  };
}

export interface EwaybillSellerBuyerDetails {
  readonly sellerDetails: EwaybillPartner;
  readonly dispatchDetails: EwaybillPartner;
  readonly buyerDetails: EwaybillPartner;
  readonly shipToDetails: EwaybillPartner;
}

/**
 * `_get_seller_buyer_details` (l10n_in_ewaybill.py:172-185): for an outbound
 * move the vendor sells and the company buys; otherwise the
 * `_get_l10n_in_seller_buyer_party` mapping from account_invoice.py:549-557.
 * A missing warehouse address falls back to the company partner.
 */
export function getSellerBuyerDetails(move: EwaybillMove): EwaybillSellerBuyerDetails {
  if (isOutboundMoveType(move.moveType)) {
    return {
      sellerDetails: move.partner,
      dispatchDetails: move.partnerShipping ?? move.partner,
      buyerDetails: move.companyPartner,
      shipToDetails: move.warehouseAddress ?? move.companyPartner,
    };
  }
  return {
    sellerDetails: move.companyPartner,
    dispatchDetails: move.warehouseAddress ?? move.companyPartner,
    buyerDetails: move.partner,
    shipToDetails: move.partnerShipping ?? move.partner,
  };
}

/**
 * `_get_billing_partner` (l10n_in_ewaybill.py:422-427): bill-from for an
 * incoming e-waybill, bill-to otherwise.
 */
export function getBillingPartner(input: {
  readonly isIncoming: boolean;
  readonly partnerBillFrom: EwaybillPartner;
  readonly partnerBillTo: EwaybillPartner;
}): EwaybillPartner {
  return input.isIncoming ? input.partnerBillFrom : input.partnerBillTo;
}

export interface EwaybillEditableFlags {
  readonly isBillToEditable: boolean;
  readonly isBillFromEditable: boolean;
  readonly isShipToEditable: boolean;
  readonly isShipFromEditable: boolean;
}

/**
 * `_compute_is_editable` (l10n_in_ewaybill.py:239-251): with an invoice the
 * bill partners are fixed and the shipping partners editable; without one the
 * incoming direction decides.
 */
export function computeIsEditable(input: {
  readonly hasAccountMove: boolean;
  readonly isIncoming: boolean;
}): EwaybillEditableFlags {
  if (input.hasAccountMove) {
    return {
      isBillToEditable: false,
      isBillFromEditable: false,
      isShipFromEditable: true,
      isShipToEditable: true,
    };
  }
  return {
    isBillToEditable: !input.isIncoming,
    isBillFromEditable: input.isIncoming,
    isShipFromEditable: !input.isIncoming,
    isShipToEditable: input.isIncoming,
  };
}
