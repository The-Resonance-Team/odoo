import { pythonStr } from './python-repr';
import { stateForPreprod, type PosEtaState } from './state';

/** Python truthiness of a JSON value: empty containers and 0 are false, NaN is true. */
function isPythonTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false || value === 0 || value === '') {
    return false;
  }
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return true;
}

/**
 * `pos.order._l10n_eg_edi_pos_flatten_error`
 * (l10n_eg_edi_pos/models/pos_order.py:390-399): strings pass through, dict
 * values and list elements are flattened depth-first, everything else is
 * Python `str()`, and empty fragments are dropped. Non-empty lines are joined
 * with a newline.
 */
export function flattenEtaError(payload: unknown): string {
  if (!isPythonTruthy(payload)) return '';
  if (typeof payload === 'string') return payload;
  if (Array.isArray(payload)) {
    return payload.map(flattenEtaError).filter(Boolean).join('\n');
  }
  if (typeof payload === 'object' && payload !== null) {
    return Object.values(payload).map(flattenEtaError).filter(Boolean).join('\n');
  }
  return pythonStr(payload);
}

/**
 * The `write` values of the postprocess branches
 * (l10n_eg_edi_pos/models/pos_order.py:345-388). A key that is absent is not
 * written; `uuid: ''` clears a stored uuid, and a missing uuid keeps it (a
 * rejection keeps it so a resend can reference it).
 */
export interface EtaResponseWrites {
  readonly state?: PosEtaState;
  readonly error?: string;
  readonly uuid?: '';
  readonly toInvoice?: false;
  readonly submissionUuid?: string;
  readonly qr?: string;
}

export interface EtaResponsePlan {
  readonly outcome: 'error' | 'rejected' | 'accepted';
  /** The value `_l10n_eg_edi_pos_send` returns; empty only on acceptance. */
  readonly errorMessage: string;
  readonly writes: EtaResponseWrites;
  /** `config_id.l10n_eg_edi_pos_last_uuid = receipt_uuid` on acceptance only. */
  readonly advanceChain: boolean;
}

export interface EtaResponseInput {
  readonly response: Record<string, unknown>;
  /** `self.l10n_eg_edi_pos_uuid`. */
  readonly receiptUuid: string;
  readonly preprod: boolean;
  /** `self._l10n_eg_edi_pos_get_qr_url()`, computed on acceptance. */
  readonly qrUrl: string;
}

function documentsWithUuid(
  response: Record<string, unknown>,
  key: 'acceptedDocuments' | 'rejectedDocuments',
  uuid: string,
): Record<string, unknown> | undefined {
  const documents = response[key];
  if (!Array.isArray(documents)) return undefined;
  return (documents as Record<string, unknown>[]).find((document) => document.uuid === uuid);
}

/**
 * `pos.order._l10n_eg_edi_pos_postprocess_response`
 * (l10n_eg_edi_pos/models/pos_order.py:345-388): a top-level `error` parks the
 * order in `to_send` for a warning blocking level and `error` otherwise; a
 * rejected document keeps its uuid; an accepted document advances the chain,
 * stores the submission id and the QR URL; any other shape is an error.
 */
export function planEtaResponse(input: EtaResponseInput): EtaResponsePlan {
  const { response } = input;

  if (isPythonTruthy(response.error)) {
    const state = response.blocking_level === 'warning' ? 'to_send' : 'error';
    const errorMessage = flattenEtaError(response.error);
    return {
      outcome: 'error',
      errorMessage,
      writes: {
        state: stateForPreprod(state, input.preprod),
        error: errorMessage,
        uuid: '',
        toInvoice: false,
      },
      advanceChain: false,
    };
  }

  const rejected = documentsWithUuid(response, 'rejectedDocuments', input.receiptUuid);
  if (rejected) {
    const errorMessage = flattenEtaError(rejected.error);
    return {
      outcome: 'rejected',
      errorMessage,
      writes: {
        state: stateForPreprod('rejected', input.preprod),
        error: errorMessage,
        toInvoice: false,
      },
      advanceChain: false,
    };
  }

  const accepted = documentsWithUuid(response, 'acceptedDocuments', input.receiptUuid);
  if (accepted) {
    return {
      outcome: 'accepted',
      errorMessage: '',
      writes: {
        state: stateForPreprod('sent', input.preprod),
        submissionUuid:
          typeof response.submissionId === 'string'
            ? response.submissionId
            : response.submissionId
              ? String(response.submissionId)
              : '',
        error: '',
        qr: input.qrUrl,
      },
      advanceChain: true,
    };
  }

  const errorMessage = 'Unexpected response from ETA.';
  return {
    outcome: 'error',
    errorMessage,
    writes: {
      state: stateForPreprod('error', input.preprod),
      error: errorMessage,
      uuid: '',
      toInvoice: false,
    },
    advanceChain: false,
  };
}

export interface EtaSendStartInput {
  readonly validationErrors: readonly string[];
  readonly preprod: boolean;
  /** `compute_eta_uuid(payload)`, computed by the parent addon. */
  readonly receiptUuid: string;
  readonly token: string;
  /** The message returned beside the token; empty on success. */
  readonly tokenError: string;
}

export interface EtaSendStartWrites {
  readonly state: PosEtaState;
  readonly error: string;
  readonly toInvoice: false;
}

export type EtaSendStartPlan =
  | {
      readonly outcome: 'invalid' | 'auth-error';
      readonly errorMessage: string;
      readonly writes: EtaSendStartWrites;
      readonly headerUuid: null;
      readonly token: null;
    }
  | {
      readonly outcome: 'submit';
      readonly errorMessage: '';
      readonly writes: null;
      readonly headerUuid: string;
      readonly token: string;
    };

/**
 * The decision part of `pos.order._l10n_eg_edi_pos_send`
 * (l10n_eg_edi_pos/models/pos_order.py:63-109): validation errors short-circuit
 * to an error state with `to_invoice` off, an authentication error does the
 * same, and only then is the receipt submitted with the uuid in its header.
 * The HTTP call, envelope write and chatter post are out of scope.
 */
export function planEtaSendStart(input: EtaSendStartInput): EtaSendStartPlan {
  if (input.validationErrors.length > 0) {
    const errorMessage = input.validationErrors.join('\n');
    return {
      outcome: 'invalid',
      errorMessage,
      writes: {
        state: stateForPreprod('error', input.preprod),
        error: errorMessage,
        toInvoice: false,
      },
      headerUuid: null,
      token: null,
    };
  }
  if (input.tokenError) {
    const errorMessage = input.tokenError;
    return {
      outcome: 'auth-error',
      errorMessage,
      writes: {
        state: stateForPreprod('error', input.preprod),
        error: errorMessage,
        toInvoice: false,
      },
      headerUuid: null,
      token: null,
    };
  }
  return {
    outcome: 'submit',
    errorMessage: '',
    writes: null,
    headerUuid: input.receiptUuid,
    token: input.token,
  };
}
