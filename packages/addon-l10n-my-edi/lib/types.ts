// Shared plain-data types for the Malaysian MyInvois EDI port.
// Odoo passes recordsets between these helpers; the rewrite passes plain
// snapshots so every function stays database-free (packages/README.md).
// Sources: odoo-old/addons/l10n_my_edi/models/*.py

/** `account.move.move_type` values the addon reacts to. */
export type MoveType = 'out_invoice' | 'out_refund' | 'in_invoice' | 'in_refund';

/** `myinvois.document.myinvois_state` selection (myinvois_document.py:88-101). */
export type MyInvoisState = 'in_progress' | 'valid' | 'rejected' | 'invalid' | 'cancelled';

/** `account.tax.l10n_my_tax_type` selection (account_tax.py:11-22). */
export type MalaysianTaxType = '01' | '02' | '03' | '04' | '05' | '06' | 'E';

/** `account.move.move_type` partner role used by the party nodes. */
export type PartyRole = 'supplier' | 'customer' | 'delivery';

/** MyInvois document type code carried by `cbc:InvoiceTypeCode`. */
export type DocumentTypeCode = '01' | '02' | '03' | '04' | '11' | '12' | '13' | '14';

/** A partner reference as needed by the document/document-type helpers. */
export interface PartnerRef {
  readonly id: number;
  readonly name: string;
  readonly displayName?: string;
}

/** A MyInvois document reference (the ORM record, reduced to its identity). */
export interface MyInvoisDocumentRef {
  readonly id?: number;
  readonly name?: string | null;
  readonly externalUuid?: string | null;
  readonly hasFile?: boolean;
  readonly firstInvoiceRef?: string | null;
  readonly decodedOriginalDocumentId?: string | null;
  readonly invoiceIds?: readonly number[];
}

/** Error payload returned by the EDI proxy (myinvois_document.py:578-657). */
export interface MyInvoisError {
  readonly reference: string;
  readonly target?: string | null;
  readonly data?: unknown;
}
