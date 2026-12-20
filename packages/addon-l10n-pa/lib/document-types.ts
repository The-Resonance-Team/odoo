// LATAM document types of Odoo 20 l10n_pa as plain data.
// Source: odoo-old/addons/l10n_pa/data/l10n_latam.document.type.csv:2-10
// (9 rows, country `base.pa`). Odoo loads them as records; this module keeps
// the definitions and performs no ORM work.

/** One l10n_latam.document.type definition. */
export interface PaDocumentTypeRow {
  readonly xmlid: string;
  /** Two-digit DGI code. */
  readonly code: string;
  readonly name: string;
  /** Spanish name (the CSV `name@es_419` column). */
  readonly nameEs419: string;
  /** `invoice`, `credit_note` or `debit_note`. */
  readonly internalType: string;
  /** Printed document prefix, e.g. `FE` for an electronic invoice. */
  readonly docCodePrefix: string;
  readonly countryCode: 'PA';
  readonly active: boolean;
}

/** The 9 document types, in CSV order. */
export const PA_DOCUMENT_TYPES: readonly PaDocumentTypeRow[] = [
  {
    xmlid: 'document_type_01',
    code: '01',
    name: 'Internal Operation Electronic Invoice',
    nameEs419: 'Factura de Operación Interna',
    internalType: 'invoice',
    docCodePrefix: 'FE',
    countryCode: 'PA',
    active: true,
  },
  {
    xmlid: 'document_type_02',
    code: '02',
    name: 'Import Electronic Invoice',
    nameEs419: 'Factura de Importación',
    internalType: 'invoice',
    docCodePrefix: 'FI',
    countryCode: 'PA',
    active: true,
  },
  {
    xmlid: 'document_type_03',
    code: '03',
    name: 'Export Electronic Invoice',
    nameEs419: 'Factura de Exportación',
    internalType: 'invoice',
    docCodePrefix: 'FX',
    countryCode: 'PA',
    active: true,
  },
  {
    xmlid: 'document_type_04',
    code: '04',
    name: 'Electronic Credit Note (references one or more E-Invoices)',
    nameEs419: 'Nota de Crédito referente a una o varias FE',
    internalType: 'credit_note',
    docCodePrefix: 'NC',
    countryCode: 'PA',
    active: true,
  },
  {
    xmlid: 'document_type_05',
    code: '05',
    name: 'Electronic Debit Note (references one or more E-Invoices)',
    nameEs419: 'Nota de Débito referente a una o varias FE',
    internalType: 'debit_note',
    docCodePrefix: 'ND',
    countryCode: 'PA',
    active: true,
  },
  {
    xmlid: 'document_type_06',
    code: '06',
    name: 'Generic Electronic Credit Note',
    nameEs419: 'Nota de Crédito Genérica',
    internalType: 'credit_note',
    docCodePrefix: 'NCG',
    countryCode: 'PA',
    active: true,
  },
  {
    xmlid: 'document_type_07',
    code: '07',
    name: 'Generic Electronic Debit Note',
    nameEs419: 'Nota de Débito Genérica',
    internalType: 'debit_note',
    docCodePrefix: 'NDG',
    countryCode: 'PA',
    active: true,
  },
  {
    xmlid: 'document_type_08',
    code: '08',
    name: 'Free Zone Electronic Invoice',
    nameEs419: 'Factura de Zona Franca',
    internalType: 'invoice',
    docCodePrefix: 'FZF',
    countryCode: 'PA',
    active: false,
  },
  {
    xmlid: 'document_type_09',
    code: '09',
    name: 'Reimbursement',
    nameEs419: 'Reembolso',
    internalType: 'invoice',
    docCodePrefix: 'RE',
    countryCode: 'PA',
    active: false,
  },
];

/** Document-type lookup by chart-template xmlid. */
export const PA_DOCUMENT_TYPES_BY_XMLID: ReadonlyMap<string, PaDocumentTypeRow> = new Map(
  PA_DOCUMENT_TYPES.map((row) => [row.xmlid, row]),
);
