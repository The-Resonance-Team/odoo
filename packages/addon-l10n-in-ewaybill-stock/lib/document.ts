// Pure port of the stock branches of the l10n.in.ewaybill document computes.
// Sources: odoo-old/addons/l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:33-107
// and the inherited base methods in
// odoo-old/addons/l10n_in_ewaybill/models/l10n_in_ewaybill.py:152-190,208-223,263-266
// (Odoo 20 @ 67611077d3ee).

/**
 * `_get_ewaybill_dependencies` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:39-40):
 * the fields whose changes recompute the e-waybill document computes.
 */
export const EWAYBILL_DEPENDENCIES = ['account_move_id', 'picking_id'] as const;

export interface EwaybillStockPickingRef {
  /** `name` */
  readonly name: string | null;
  /** `date_done` */
  readonly dateDone: string | null;
}

export interface EwaybillAccountMoveRef {
  /** `name` */
  readonly name: string | null;
  /** `ref` */
  readonly ref: string | null;
  /** `date` */
  readonly date: string | null;
  /** `is_purchase_document(True)` */
  readonly isPurchaseDocument: boolean;
}

export interface EwaybillDocumentDetails {
  readonly documentNumber: string | null;
  readonly documentDate: string | null;
}

/**
 * `_get_ewaybill_document_details` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:48-60):
 * a picking uses its name and `date_done`. Without one the base rules apply
 * (l10n_in_ewaybill.py:155-166): purchase documents use `ref` falling back to
 * `name`, other documents use `name`, and the date is `move.date`.
 */
export function ewaybillDocumentDetails(input: {
  readonly picking: EwaybillStockPickingRef | null;
  readonly accountMove: EwaybillAccountMoveRef | null;
}): EwaybillDocumentDetails {
  if (input.picking) {
    return { documentNumber: input.picking.name, documentDate: input.picking.dateDone };
  }
  const move = input.accountMove;
  if (!move) return { documentNumber: null, documentDate: null };
  return {
    documentNumber: move.isPurchaseDocument ? move.ref || move.name : move.name,
    documentDate: move.date,
  };
}

/**
 * `_get_ewaybill_company` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:42-46):
 * the picking's company when there is one, otherwise the account move's.
 */
export function ewaybillCompany<C>(input: {
  readonly picking: { readonly company: C } | null;
  readonly accountMove: { readonly company: C } | null;
}): C | null {
  if (input.picking) return input.picking.company;
  return input.accountMove?.company ?? null;
}

/**
 * `_is_incoming` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:90-94): for
 * a picking, an incoming operation. Without one the base rule applies
 * (l10n_in_ewaybill.py:187-190): an outbound account move is "incoming".
 */
export function isIncomingEwaybill(input: {
  readonly pickingTypeCode: string | null;
  readonly accountMoveIsOutbound?: boolean;
}): boolean {
  if (input.pickingTypeCode !== null) return input.pickingTypeCode === 'incoming';
  return input.accountMoveIsOutbound ?? false;
}

export interface SellerBuyerDetails<P> {
  readonly sellerDetails: P;
  readonly dispatchDetails: P;
  readonly buyerDetails: P;
  readonly shipToDetails: P;
}

export interface SellerBuyerInput<P> {
  /** `_is_incoming()` */
  readonly isIncoming: boolean;
  /** `picking_type_id.code` */
  readonly pickingTypeCode: string;
  /** `picking_id.partner_id` */
  readonly partner: P;
  /** `picking_id.company_id.partner_id` */
  readonly companyPartner: P;
  /** `picking_id.picking_type_id.warehouse_id.partner_id` */
  readonly warehousePartner: P;
  /** `picking_id._l10n_in_get_invoice_partner()`; null when unset */
  readonly invoicePartner: P | null;
  /** `picking_id._get_l10n_in_dropship_dest_partner()`; null when unset */
  readonly dropshipDestination: P | null;
}

/**
 * `_get_seller_buyer_details` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:62-88):
 * incoming transfers buy into the company and ship to the warehouse; outgoing
 * ones sell from the company and warehouse. A dropship transfer with a
 * destination partner swaps ship-to for the destination and dispatch for the
 * picking partner.
 */
export function sellerBuyerDetails<P>(input: SellerBuyerInput<P>): SellerBuyerDetails<P> {
  const details: SellerBuyerDetails<P> = input.isIncoming
    ? {
        sellerDetails: input.partner,
        dispatchDetails: input.partner,
        buyerDetails: input.companyPartner,
        shipToDetails: input.warehousePartner,
      }
    : {
        sellerDetails: input.companyPartner,
        dispatchDetails: input.warehousePartner,
        buyerDetails: input.invoicePartner ?? input.partner,
        shipToDetails: input.partner,
      };
  if (input.pickingTypeCode === 'dropship' && input.dropshipDestination) {
    return {
      ...details,
      shipToDetails: input.dropshipDestination,
      dispatchDetails: input.partner,
    };
  }
  return details;
}

/**
 * `_compute_display_name` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:33-37)
 * on top of the base (l10n_in_ewaybill.py:263-266): a challan always displays
 * "Challan", a pending e-waybill "Pending", anything else its number.
 */
export function ewaybillDisplayName(input: {
  readonly state: string;
  readonly name: string | null;
}): string | null {
  if (input.state === 'challan') return 'Challan';
  if (input.state === 'pending') return 'Pending';
  return input.name;
}

export type FiscalPositionDecision<F> =
  | { readonly changed: false }
  | { readonly changed: true; readonly fiscalPosition: F | null };

export interface FiscalPositionInput<F> {
  readonly hasPicking: boolean;
  /** `state` */
  readonly state: string;
  /** `_is_incoming()` */
  readonly isIncoming: boolean;
  /** `partner_bill_from_id.id`; null when unset */
  readonly partnerBillFromId: number | null;
  /** `partner_bill_to_id.id`; null when unset */
  readonly partnerBillToId: number | null;
  /** `account.fiscal.position._get_fiscal_position(partner)` */
  readonly fiscalPositionForPartner: (partnerId: number | null) => F | null;
  /** `picking_id._l10n_in_get_fiscal_position()` */
  readonly pickingFiscalPosition: F | null;
}

/**
 * `_compute_fiscal_position` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:96-107):
 * for a pending e-waybill with a picking, the fiscal position of the bill-from
 * partner (incoming, when set) or bill-to partner, falling back to the
 * picking's own fiscal position. Otherwise the field is left unchanged.
 */
export function computeEwaybillFiscalPosition<F>(
  input: FiscalPositionInput<F>,
): FiscalPositionDecision<F> {
  if (!input.hasPicking || input.state !== 'pending') return { changed: false };
  const partnerId =
    input.isIncoming && input.partnerBillFromId ? input.partnerBillFromId : input.partnerBillToId;
  return {
    changed: true,
    fiscalPosition: input.fiscalPositionForPartner(partnerId) ?? input.pickingFiscalPosition,
  };
}
