// Record identity helpers around the stored JSON document.
import type { DocumentDict, RecordIdentifier } from './types';

/**
 * `_extract_record_identifiers` (verifactu_document.py:227-257): the IDFactura fields, the
 * fields the fingerprint of this and the next record reads, the QR fields and the
 * ImporteRectificacion fields. A cancellation reads the `*Anulada` names.
 */
export function extractRecordIdentifiers(documentDict: DocumentDict): RecordIdentifier {
  const cancellation = 'RegistroAnulacion' in documentDict;
  const recordType = cancellation ? 'RegistroAnulacion' : 'RegistroAlta';
  const recordTypeVals = documentDict[recordType];
  if (!recordTypeVals) throw new Error(`Missing ${recordType} in document`);
  const idFactura = recordTypeVals.IDFactura;

  const identifiers: RecordIdentifier = {
    FechaHoraHusoGenRegistro: recordTypeVals.FechaHoraHusoGenRegistro,
    Huella: recordTypeVals.Huella,
  };
  if (cancellation) {
    identifiers.IDEmisorFactura = idFactura.IDEmisorFacturaAnulada;
    identifiers.NumSerieFactura = idFactura.NumSerieFacturaAnulada;
    identifiers.FechaExpedicionFactura = idFactura.FechaExpedicionFacturaAnulada;
  } else {
    identifiers.IDEmisorFactura = idFactura.IDEmisorFactura;
    identifiers.NumSerieFactura = idFactura.NumSerieFactura;
    identifiers.FechaExpedicionFactura = idFactura.FechaExpedicionFactura;
    identifiers.TipoFactura = recordTypeVals.TipoFactura;
    identifiers.CuotaTotal = recordTypeVals.CuotaTotal;
    identifiers.ImporteTotal = recordTypeVals.ImporteTotal;
    identifiers.FechaOperacion = recordTypeVals.FechaOperacion; // optional
  }
  return identifiers;
}

/** The record type key of a document dict (verifactu_document.py:232-233). */
export function recordTypeOf(documentDict: DocumentDict): 'RegistroAlta' | 'RegistroAnulacion' {
  return 'RegistroAnulacion' in documentDict ? 'RegistroAnulacion' : 'RegistroAlta';
}

/** Python's `str` of a string tuple element: `repr` with single quotes. */
function pyReprString(value: string): string {
  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\t/g, '\\t');
  return `'${escaped}'`;
}

/**
 * `str((invoice_issuer, invoice_name))` used as the `record_info` key
 * (verifactu_document.py:1116,1300-1302). Kept as the Python tuple text so response maps
 * stay comparable with Odoo's.
 */
export function recordKey(issuer: string, name: string): string {
  return `(${pyReprString(issuer)}, ${pyReprString(name)})`;
}

/** `_extract_record_key` (verifactu_document.py:1300-1302). */
export function extractRecordKey(documentDict: DocumentDict): string {
  const identifier = extractRecordIdentifiers(documentDict);
  return recordKey(identifier.IDEmisorFactura ?? '', identifier.NumSerieFactura ?? '');
}

/**
 * `_get_document_dict` (verifactu_document.py:214-219): an empty dict without an attachment,
 * otherwise the parsed JSON content.
 */
export function parseDocumentJson(content: string | null | undefined): DocumentDict {
  if (!content) return {};
  return JSON.parse(content) as DocumentDict;
}

/**
 * `_compute_json_attachment_filename` (verifactu_document.py:202-207) and the filename
 * part of `_compute_xml_attachment` (verifactu_document.py:1316-1323): the document type in
 * Spanish, the chain index and the extension.
 */
export function attachmentFilename(input: {
  documentType: 'submission' | 'cancellation';
  chainIndex: number;
  extension: 'json' | 'xml';
}): string {
  const documentType = input.documentType === 'cancellation' ? 'anulacion' : 'alta';
  return `verifactu_registro_${input.chainIndex}_${documentType}.${input.extension}`;
}
