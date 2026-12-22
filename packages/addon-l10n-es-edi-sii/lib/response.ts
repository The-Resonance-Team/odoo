/**
 * SII web-service response mapping.
 *
 * Port of `_process_response` (l10n_es_edi_sii/models/l10n_es_edi_sii_document.py:395-460).
 * The zeep response is modelled as plain values.
 */
import type { SiiDocumentState } from './types';
import type { SiiResponseOutcome } from './state';

export interface SiiResponseLine {
  /** `IDFactura.NumSerieFacturaEmisor`. */
  readonly invoiceNumber: string;
  /** `EstadoRegistro`. */
  readonly state: string;
  /** `IDFactura.IDEmisorFactura.NIF`, when the response carries one. */
  readonly partnerNif?: string | null;
  readonly csv?: string | null;
  /** `RegistroDuplicado.EstadoRegistro`. */
  readonly duplicateState?: string | null;
  readonly errorCode?: string | number | null;
  readonly errorDescription?: string | null;
}

export interface SiiResponse {
  /** `EstadoEnvio`. */
  readonly state: string;
  /** `CSV` of the whole submission. */
  readonly csv: string;
  readonly lines: readonly SiiResponseLine[];
}

export interface SiiResponseDocument {
  readonly id: number;
  /** `move.name`. */
  readonly invoiceName: string;
  /** `move.ref`. */
  readonly invoiceRef?: string | null;
  readonly state: SiiDocumentState;
  readonly isSale: boolean;
  /** NIF of the partner identification used for matching a purchase document. */
  readonly partnerNif?: string | null;
  /** `move.l10n_es_edi_csv`, the CSV of the last document. */
  readonly moveCsv?: string | null;
}

/** markupsafe's `escape`: Odoo's `html_escape`. */
export function htmlEscape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll("'", '&#39;')
    .replaceAll('"', '&#34;');
}

const findDocument = (
  documents: readonly SiiResponseDocument[],
  line: SiiResponseLine,
): SiiResponseDocument | undefined => {
  if (documents.length === 0) return undefined;
  const first = documents[0]!;
  if (first.isSale) {
    return documents.find((document) => document.invoiceName.slice(0, 60) === line.invoiceNumber);
  }

  const candidates = documents.filter(
    (document) => (document.invoiceRef ?? '').slice(0, 60) === line.invoiceNumber,
  );
  if (candidates.length <= 1) return candidates[0];
  const byNif = candidates.find((candidate) => candidate.partnerNif === line.partnerNif);
  return byNif ?? candidates[0];
};

/**
 * Maps one SII response to the documents of the submission. Documents the
 * response does not mention fall back to \`Unknown response state\`, exactly
 * like Odoo's final loop.
 */
export function processSiiResponse(
  response: SiiResponse,
  documents: readonly SiiResponseDocument[],
  options: { readonly error1117?: boolean } = {},
): Map<number, SiiResponseOutcome> {
  const results = new Map<number, SiiResponseOutcome>();

  if (response.state === 'Correcto') {
    for (const document of documents) {
      results.set(document.id, {
        success: true,
        csv: response.csv,
        responseMessage: 'Correcto',
      });
    }
    return results;
  }

  for (const line of response.lines) {
    const document = findDocument(documents, line);
    if (!document) continue;

    const lineCsv = line.csv || response.csv;

    if (line.state === 'Correcto') {
      results.set(document.id, { success: true, csv: lineCsv, responseMessage: 'Correcto' });
    } else if (line.state === 'AceptadoConErrores') {
      results.set(document.id, {
        success: true,
        csv: lineCsv,
        acceptedWithErrors: true,
        responseMessage: `Accepted with errors: ${htmlEscape(line.errorDescription ?? '')}`,
      });
    } else if (
      (line.duplicateState && line.duplicateState === 'Correcta') ||
      (document.state === 'to_cancel' && String(line.errorCode) === '3001')
    ) {
      results.set(document.id, {
        success: true,
        csv: lineCsv || document.moveCsv,
        responseMessage: 'Duplicated/Already processed.',
      });
    } else if (String(line.errorCode) === '1117' && !options.error1117) {
      results.set(document.id, { success: false, error1117: true });
    } else {
      results.set(document.id, {
        success: false,
        responseMessage: `[${String(line.errorCode)}] ${line.errorDescription ?? ''}`,
      });
    }
  }

  for (const document of documents) {
    if (!results.has(document.id)) {
      results.set(document.id, { success: false, responseMessage: 'Unknown response state' });
    }
  }

  return results;
}
