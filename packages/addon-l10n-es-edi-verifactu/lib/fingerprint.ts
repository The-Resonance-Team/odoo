// The AEAT "huella" (fingerprint) of a Veri*Factu record.
import { sha256Hex } from './sha256';
import type { VerifactuRecordDict } from './types';

/** `_sha256` (verifactu_document.py:40-43): UTF-8 SHA-256, uppercase hex. */
export function sha256Upper(value: string): string {
  return sha256Hex(value).toUpperCase();
}

/** The record-level values `_fingerprint` reads (verifactu_document.py:936-956). */
export interface FingerprintRenderVals {
  cancellation: boolean;
  recordType: 'RegistroAlta' | 'RegistroAnulacion';
  RegistroAlta?: VerifactuRecordDict;
  RegistroAnulacion?: VerifactuRecordDict;
}

/**
 * `_fingerprint` (verifactu_document.py:936-956): the documented AEAT hash over the
 * ID-factura pairs, the submission-only TipoFactura/CuotaTotal/ImporteTotal, the previous
 * record's Huella (empty for the first record) and FechaHoraHusoGenRegistro, joined as
 * `field=value` with `&` after stripping each value.
 */
export function fingerprint(renderVals: FingerprintRenderVals): string {
  const recordTypeVals = (
    renderVals.recordType === 'RegistroAlta'
      ? renderVals.RegistroAlta
      : renderVals.RegistroAnulacion
  ) as VerifactuRecordDict | undefined;
  if (!recordTypeVals) throw new Error(`Missing ${renderVals.recordType} in render values`);
  const idFactura = recordTypeVals.IDFactura as Record<string, string>;
  const registroAnterior = recordTypeVals.Encadenamiento?.RegistroAnterior as
    | { Huella?: string }
    | undefined;
  const extraKeys = renderVals.cancellation ? [] : ['TipoFactura', 'CuotaTotal', 'ImporteTotal'];
  const fingerprintValues: Array<[string, unknown]> = [
    ...Object.entries(idFactura),
    ...extraKeys.map((key): [string, unknown] => [key, recordTypeVals[key]]),
    ['Huella', registroAnterior?.Huella ?? ''],
    ['FechaHoraHusoGenRegistro', recordTypeVals.FechaHoraHusoGenRegistro],
  ];
  const text = fingerprintValues
    .map(([field, value]) => `${field}=${String(value).trim()}`)
    .join('&');
  return sha256Upper(text);
}

/**
 * `_get_db_identifier` (verifactu_document.py:873-876): the installation number is the
 * SHA-256 of `database.uuid`, not the uuid itself. The parameter read is the caller's.
 */
export function databaseIdentifier(databaseUuid: string): string {
  return sha256Upper(databaseUuid);
}
