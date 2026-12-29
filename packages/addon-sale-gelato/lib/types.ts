// Plain payload shapes shared by the sale_gelato ports. They mirror the dicts
// Odoo builds for the Gelato API; no ORM records.

/** The address dict of `_gelato_prepare_address_payload` (models/res_partner.py:66-88). */
export interface GelatoAddressPayload {
  readonly companyName: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly addressLine1: string | null;
  readonly addressLine2: string | null;
  readonly state: string | null;
  readonly city: string | null;
  readonly postCode: string | null;
  readonly country: string | null;
  readonly email: string | null;
  readonly phone: string;
}

/** One file of an 'orders' request (`_gelato_prepare_file_payload`, product_document.py:13-29). */
export interface GelatoFilePayload {
  readonly type: string;
  readonly url: string;
}

/** One item of an 'orders' request (`_gelato_prepare_items_payload`, sale_order.py:152-179). */
export interface GelatoItemPayload {
  readonly itemReferenceId: number;
  readonly productUid: string;
  readonly files: readonly GelatoFilePayload[];
  readonly quantity: number;
}
