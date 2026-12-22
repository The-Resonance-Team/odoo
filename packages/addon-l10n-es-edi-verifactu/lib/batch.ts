// Building a SOAP batch and reading the AEAT response. The transport itself is out of scope.
import { isNifLengthValid } from './partner';
import { recordKey } from './record';
import type {
  DocumentDict,
  PartnerIdValues,
  VerifactuDocumentState,
  VerifactuDocumentType,
} from './types';

/** Odoo's batch size (verifactu_document.py:29). */
export const BATCH_LIMIT = 1000;

export const AEAT_ERROR_TITLE =
  'The Veri*Factu document contains the following errors according to the AEAT';
export const GENERIC_ERROR_TITLE = 'Error';
export const RECORD_NOT_FOUND_ERROR =
  'We could not find any information about the record in the linked batch document.';

/** `EstadoRegistroType` to document state (verifactu_document.py:1088-1092). */
export const REGISTRATION_STATE_MAP: Record<string, VerifactuDocumentState> = {
  Incorrecto: 'rejected',
  AceptadoConErrores: 'registered_with_errors',
  Correcto: 'accepted',
};

/** `EstadoRegistroSFType` of a duplicate to document state (verifactu_document.py:1093-1098). */
export const DUPLICATE_STATE_MAP: Record<string, VerifactuDocumentState | 'cancelled'> = {
  AceptadaConErrores: 'registered_with_errors',
  Correcta: 'accepted',
  Anulada: 'cancelled',
};

export interface RegistrationDuplicate {
  state: VerifactuDocumentState | 'cancelled';
  errors: string[];
}

export interface RegistrationRecordInfo {
  state: VerifactuDocumentState;
  cancellation: boolean;
  errors: string[];
  duplicate?: RegistrationDuplicate | null;
}

/** The zeep response shape `_send_batch` reads (verifactu_document.py:1073-1145). */
export interface AeatRegistrationResponse {
  CSV?: string;
  TiempoEsperaEnvio: string | number;
  RespuestaLinea: Array<{
    IDFactura: { IDEmisorFactura: string; NumSerieFactura: string };
    Operacion?: { TipoOperacion?: string };
    EstadoRegistro: string;
    CodigoErrorRegistro?: string | null;
    DescripcionErrorRegistro?: string | null;
    RegistroDuplicado?: {
      EstadoRegistroDuplicado: string;
      CodigoErrorRegistro?: string | null;
      DescripcionErrorRegistro?: string | null;
    } | null;
  }>;
}

export interface ParsedRegistrationResponse {
  responseCsv: string | null;
  waitingTimeSeconds: number;
  recordInfo: Record<string, RegistrationRecordInfo>;
}

/**
 * The response-reading part of `_send_batch` (verifactu_document.py:1073-1145): CSV,
 * waiting time and one entry per `RespuestaLinea` keyed like Odoo's `str(tuple)` of
 * (issuer, invoice name). An unknown state code raises like Odoo's dict lookup.
 */
export function parseRegistrationResponse(
  response: AeatRegistrationResponse,
): ParsedRegistrationResponse {
  const recordInfo: Record<string, RegistrationRecordInfo> = {};
  for (const responseLine of response.RespuestaLinea) {
    const recordId = responseLine.IDFactura;
    const key = recordKey(recordId.IDEmisorFactura.trim(), recordId.NumSerieFactura.trim());
    const receivedState = responseLine.EstadoRegistro;
    const state = REGISTRATION_STATE_MAP[receivedState];
    if (!state) throw new Error(`Unknown AEAT registration state: ${receivedState}`);

    let duplicate: RegistrationDuplicate | null = null;
    const duplicateInfo = responseLine.RegistroDuplicado;
    if (duplicateInfo) {
      const duplicateState = DUPLICATE_STATE_MAP[duplicateInfo.EstadoRegistroDuplicado];
      if (!duplicateState) {
        throw new Error(`Unknown AEAT duplicate state: ${duplicateInfo.EstadoRegistroDuplicado}`);
      }
      duplicate = { state: duplicateState, errors: [] };
      if (duplicateState === 'rejected' || duplicateState === 'registered_with_errors') {
        duplicate.errors.push(
          `[${duplicateInfo.CodigoErrorRegistro}] ${duplicateInfo.DescripcionErrorRegistro}`,
        );
      }
    }

    const errors: string[] = [];
    if (state === 'rejected' || state === 'registered_with_errors') {
      errors.push(`[${responseLine.CodigoErrorRegistro}] ${responseLine.DescripcionErrorRegistro}`);
    }
    recordInfo[key] = {
      state,
      cancellation: responseLine.Operacion?.TipoOperacion === 'Anulacion',
      errors,
      duplicate,
    };
  }
  return {
    responseCsv: response.CSV ?? null,
    waitingTimeSeconds: Math.trunc(Number(response.TiempoEsperaEnvio)),
    recordInfo,
  };
}

export interface DocumentResponseInput {
  documentType: VerifactuDocumentType;
  state: VerifactuDocumentState | null;
  responseCsv?: string | null;
  /** The document's stored errors text, checked for Odoo's '[Read-Timeout] ' marker. */
  errors: string | null;
  recordKey: string;
  parsed: ParsedRegistrationResponse;
  batchFailure?: { errors: string[]; state: VerifactuDocumentState | null } | null;
}

export interface DocumentResponsePlan {
  /** Null clears the stored errors, a descriptor sets them (Odoo stores formatted HTML). */
  errors: { title: string; messages: string[] } | null;
  /** Absent when Odoo would not write the field, null for False. */
  state?: VerifactuDocumentState | null;
  /** Absent when Odoo would not write the field, null for False. */
  responseCsv?: string | null;
}

/**
 * The per-document part of `_send_as_batch` (verifactu_document.py:1180-1245): pick the
 * response info (batch failure, then the record's line, then a not-found error), use the
 * duplicate info only after a read timeout, decide the error title and the fields to write.
 */
export function resolveDocumentResponse(input: DocumentResponseInput): DocumentResponsePlan {
  const info: {
    errors: string[];
    state?: VerifactuDocumentState | null;
    duplicate?: RegistrationDuplicate | null;
  } = input.batchFailure
    ? { ...input.batchFailure }
    : { ...(input.parsed.recordInfo[input.recordKey] ?? { errors: [RECORD_NOT_FOUND_ERROR] }) };

  const duplicate = info.duplicate ?? null;
  if (!input.state && duplicate && input.errors && input.errors.includes('[Read-Timeout] ')) {
    if (
      input.documentType === 'submission' &&
      (duplicate.state === 'accepted' || duplicate.state === 'registered_with_errors')
    ) {
      info.state = duplicate.state;
      info.errors = duplicate.errors;
    } else if (input.documentType === 'cancellation' && duplicate.state === 'cancelled') {
      info.state = 'accepted';
      info.errors = duplicate.errors;
    }
  }

  const errorTitle = info.state ? AEAT_ERROR_TITLE : GENERIC_ERROR_TITLE;
  const plan: DocumentResponsePlan = {
    errors: info.errors.length > 0 ? { title: errorTitle, messages: info.errors } : null,
  };

  const values: Record<string, string | null | undefined> = {
    responseCsv: input.parsed.responseCsv,
    state: info.state ?? null,
  };
  const current: Record<string, string | null | undefined> = {
    responseCsv: input.responseCsv ?? null,
    state: input.state,
  };
  for (const key of ['responseCsv', 'state'] as const) {
    const newValue = values[key] ?? null;
    if (newValue || current[key]) {
      if (key === 'state') plan.state = newValue as DocumentResponsePlan['state'];
      else plan.responseCsv = newValue;
    }
  }
  return plan;
}

/**
 * `_send_as_batch_check` (verifactu_document.py:1259-1277): the company NIF must be 9
 * characters, a certificate is needed and every document in the batch must be waiting.
 */
export function batchSendCheck(input: {
  companyNif: string | null;
  hasCertificate: boolean;
  documentsCount: number;
  waitingCount: number;
}): string[] {
  const errors: string[] = [];
  if (!isNifLengthValid(input.companyNif)) {
    errors.push(
      `The NIF '${input.companyNif ?? 'None'}' of the company is not exactly 9 characters long.`,
    );
  }
  if (!input.hasCertificate) {
    errors.push('There is no certificate configured for Veri*Factu on the company.');
  }
  if (input.documentsCount !== input.waitingCount) {
    errors.push(
      'Some of the documents can not be sent. They were sent already or could not be generated correctly.',
    );
  }
  return errors;
}

/**
 * `incident` in `_send_as_batch` (verifactu_document.py:1165-1169): a document sent more
 * than 240 seconds after its creation is only registered with an AEAT error 2004, so the
 * batch flags the incident.
 */
export function hasBatchIncident(input: { documentCreateDates: Date[]; now: Date }): boolean {
  const margin = input.now.getTime() + 240_000;
  return input.documentCreateDates.some((date) => date.getTime() > margin);
}

export interface BatchDict {
  Cabecera: {
    ObligadoEmision: { NombreRazon?: string; NIF?: string };
    RemisionVoluntaria: { Incidencia: 'S' | 'N' };
  };
  RegistroFactura: DocumentDict[];
}

/**
 * `_get_batch_dict` (verifactu_document.py:1279-1298): the batch header with the obligado
 * (the emisor values for self-billing, else the company) and the optional incident flag.
 */
export function batchDict(input: {
  documentDictList: DocumentDict[];
  companyValues: PartnerIdValues;
  emisorValues?: PartnerIdValues | null;
  incident?: boolean;
}): BatchDict {
  const obligado = input.emisorValues ?? input.companyValues;
  return {
    Cabecera: {
      ObligadoEmision: {
        NombreRazon: obligado.NombreRazon,
        NIF: obligado.NIF,
      },
      RemisionVoluntaria: {
        Incidencia: input.incident ? 'S' : 'N',
      },
    },
    RegistroFactura: input.documentDictList,
  };
}

/** The waiting-time update of `_send_as_batch` (verifactu_document.py:1247-1253). */
export function nextBatchTime(input: {
  now: Date;
  waitingTimeSeconds: number | null | undefined;
}): Date | null {
  if (!input.waitingTimeSeconds) return null;
  return new Date(input.now.getTime() + input.waitingTimeSeconds * 1000);
}

/** `_cancel_after_sending` predicate (verifactu_document.py:1304-1314). */
export function shouldCancelMoveAfterSending(input: {
  moveVerifactuState: string | null;
  moveState: string;
}): boolean {
  return input.moveVerifactuState === 'cancelled' && input.moveState !== 'cancel';
}
