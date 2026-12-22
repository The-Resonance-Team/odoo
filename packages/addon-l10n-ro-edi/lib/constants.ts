// Shared CIUS-RO and E-Factura constants of Odoo 20's l10n_ro_edi.
// Source: odoo-old/addons/l10n_ro_edi/models/account_edi_xml_ubl_ciusro.py:5-6
//   DEFAULT_VAT, SECTOR_RO_CODES
// odoo-old/addons/l10n_ro_edi/models/account_move.py:17
//   HOLDING_DAYS
// odoo-old/addons/l10n_ro_edi/models/ciusro_document.py:12-24
//   l10n_ro_edi.document state selection
// odoo-old/addons/l10n_ro_edi/models/account_move.py:25-36
//   account.move l10n_ro_edi_state selection
//
// Odoo's selections are data: the labels are the English source strings and
// are not translated here.

/** Placeholder VAT used for a customer without any identifier. */
export const DEFAULT_VAT = '0000000000000';

/** Accepted Bucharest sector city names. */
export const SECTOR_RO_CODES = [
  'SECTOR1',
  'SECTOR2',
  'SECTOR3',
  'SECTOR4',
  'SECTOR5',
  'SECTOR6',
] as const;

/** CIUS-RO customization id written in the UBL document header. */
export const CIUS_RO_CUSTOMIZATION_ID =
  'urn:cen.eu:en16931:2017#compliant#urn:efactura.mfinante.ro:CIUS-RO:1.0.1';

/** Days a sent invoice without SPV index is kept before being refused. */
export const HOLDING_DAYS = 3;

/** l10n_ro_edi.document state selection (ciusro_document.py:12-24). */
export const RO_EDI_DOCUMENT_STATES = {
  invoice_sent: 'Sent',
  invoice_refused: 'Error',
  invoice_validated: 'Validated',
} as const;

export type RoEdiDocumentState = keyof typeof RO_EDI_DOCUMENT_STATES;

/** account.move l10n_ro_edi_state selection (account_move.py:25-36). */
export const RO_EDI_MOVE_STATES = {
  invoice_not_indexed: 'Not indexed',
  invoice_sent: 'Sent',
  invoice_refused: 'Refused',
  invoice_validated: 'Validated',
} as const;

export type RoEdiState = keyof typeof RO_EDI_MOVE_STATES;
