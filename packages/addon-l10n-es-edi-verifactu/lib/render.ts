// Composition of one Veri*Factu record: operation + previous submissions + amounts +
// software block, then chaining and fingerprint.
import { fingerprint, type FingerprintRenderVals } from './fingerprint';
import { renderMonetaryAmounts, type MonetaryVals } from './monetary';
import { renderOperation, type OperationVals } from './operation';
import {
  renderSistemaInformatico,
  VERIFACTU_VERSION,
  type SistemaInformaticoInput,
} from './sistema';
import { removeNoneAndFalse } from './format';
import type { RecordIdentifier, VerifactuRecordDict } from './types';

/** Everything `_render_vals` reads from `vals` (verifactu_document.py:569-608). */
export interface RenderValsInput extends OperationVals, MonetaryVals {
  verifactuState: string | null;
  rejectedBefore: boolean;
  system: SistemaInformaticoInput;
}

export interface RenderOptions {
  previousRecordIdentifier?: RecordIdentifier | null;
  /** ISO 8601 with offset, see `isoDateTimeWithOffset`; Odoo uses the Europe/Madrid clock. */
  generationTime: string;
}

export interface RenderRecordVals extends FingerprintRenderVals {
  cancellation: boolean;
  recordType: 'RegistroAlta' | 'RegistroAnulacion';
  RegistroAlta?: VerifactuRecordDict;
  RegistroAnulacion?: VerifactuRecordDict;
}

export interface PreviousSubmissionsVals {
  cancellation: boolean;
  verifactuState: string | null;
  rejectedBefore: boolean;
}

/**
 * `_render_vals_previous_submissions` (verifactu_document.py:716-750): only new records and
 * cancellations are supported, never a "subsanación" update. A cancellation says whether the
 * AEAT knows the record (`SinRegistroPrevio`) and whether it was rejected (`RechazoPrevio`);
 * a submission only marks a prior rejection.
 */
export function renderPreviousSubmissions(
  vals: PreviousSubmissionsVals,
): Record<string, string | null> {
  const registered =
    vals.verifactuState === 'registered_with_errors' || vals.verifactuState === 'accepted';
  if (vals.cancellation) {
    return {
      SinRegistroPrevio: registered ? 'N' : 'S',
      RechazoPrevio: vals.rejectedBefore ? 'S' : 'N',
    };
  }
  return {
    Subsanacion: vals.rejectedBefore ? 'S' : 'N',
    RechazoPrevio: vals.rejectedBefore ? 'X' : null,
  };
}

/**
 * `_render_vals` (verifactu_document.py:569-608): builds the RegistroAlta/RegistroAnulacion
 * dict in Odoo's order and drops None/False entries before chaining.
 */
export function renderVals(vals: RenderValsInput, options: RenderOptions): RenderRecordVals {
  const recordType = vals.cancellation ? 'RegistroAnulacion' : 'RegistroAlta';
  const recordTypeVals: Record<string, unknown> = {
    IDVersion: VERIFACTU_VERSION,
    FechaHoraHusoGenRegistro: options.generationTime,
    ...renderOperation(vals),
    ...renderPreviousSubmissions(vals),
    ...renderMonetaryAmounts(vals),
    ...renderSistemaInformatico(vals.system),
  };
  const rendered: RenderRecordVals = {
    cancellation: vals.cancellation,
    recordType,
    [recordType]: removeNoneAndFalse(recordTypeVals) as VerifactuRecordDict,
  };
  return updateRenderValsWithChainingInfo(rendered, options.previousRecordIdentifier ?? null);
}

/**
 * `_update_render_vals_with_chaining_info` (verifactu_document.py:907-934): the first record
 * of a chain says `PrimerRegistro: S`, the others point at the previous record; then the
 * SHA-256 fingerprint (`TipoHuella` 01) is computed over the final record.
 */
export function updateRenderValsWithChainingInfo(
  rendered: RenderRecordVals,
  previousRecordIdentifier: RecordIdentifier | null,
): RenderRecordVals {
  const recordTypeVals = (
    rendered.recordType === 'RegistroAlta' ? rendered.RegistroAlta : rendered.RegistroAnulacion
  ) as VerifactuRecordDict;
  const predecessor = previousRecordIdentifier ?? {};
  const firstRegistration = Object.keys(predecessor).length === 0;

  recordTypeVals.Encadenamiento = firstRegistration
    ? { PrimerRegistro: 'S' }
    : {
        RegistroAnterior: {
          IDEmisorFactura: predecessor.IDEmisorFactura,
          NumSerieFactura: predecessor.NumSerieFactura,
          FechaExpedicionFactura: predecessor.FechaExpedicionFactura,
          Huella: predecessor.Huella,
        },
      };

  recordTypeVals.TipoHuella = '01'; // "01" means SHA-256
  recordTypeVals.Huella = fingerprint(rendered);
  return rendered;
}
