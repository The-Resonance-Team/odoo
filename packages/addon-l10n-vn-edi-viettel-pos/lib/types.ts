// Shared plain-value types for the Vietnam POS e-invoicing port.
// Source: odoo-old/addons/l10n_vn_edi_viettel_pos (Odoo 20 @ 67611077d3ee).
// Recordsets, ORM fields, HTTP calls and assets stay in the caller: these
// types only describe the values the pure functions exchange.

/** One leaf of an Odoo domain: `(field, operator, value)`. */
export type PosDomainLeaf = readonly [field: string, operator: string, value: unknown];

/**
 * An Odoo domain in its classic list form (prefix operators plus leaves,
 * adjacent terms implicitly ANDed).
 */
export type PosDomain = readonly (PosDomainLeaf | '&' | '|' | '!')[];

/** A record serialized by the POS data loader (`_load_pos_data_read`). */
export type PosDataRecord = Record<string, unknown>;

/** The part of `l10n_vn_edi_viettel.sinvoice.symbol` the POS reads: its id. */
export interface PosSymbolRef {
  readonly id: number;
}

/** `l10n_vn_edi_viettel.sinvoice.symbol` as stored on the POS config/company. */
export interface PosSymbolRecord extends PosSymbolRef {
  readonly name?: string;
  readonly invoiceTemplateCode?: string;
}

/** A binary attachment value (`ir.attachment` name and raw content). */
export interface SinvoiceAttachment {
  readonly name: string;
  readonly raw: Uint8Array | string;
}

/** The `buyerInfo` object of the SInvoice JSON payload. */
export interface BuyerInfo {
  buyerAddressLine?: string;
  buyerNotGetInvoice?: number;
  [key: string]: unknown;
}

/** The SInvoice JSON payload, as built by `_l10n_vn_edi_generate_invoice_json`. */
export interface SinvoiceJsonValues {
  buyerInfo?: BuyerInfo;
  [key: string]: unknown;
}

/** Invoice values passed between `_prepare_invoice_vals` overrides. */
export type InvoiceVals = Record<string, unknown>;
