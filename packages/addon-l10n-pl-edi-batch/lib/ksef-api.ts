// The KSeF API values of the batch download, ported from Odoo 20's
// l10n_pl_edi_batch/tools/ksef_api_service.py.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/tools/ksef_api_service.py
//   ROLES (:15-20)
//   b64 (:38-43), u64 (:46-51), pretty_json (:54-55)
//   download_batch_status (:70-86)
//   download_batch_request (:88-111)
//
// The HTTP client, authentication and the encryption with KSeF's public key
// stay out of scope; only the request/answer values are ported.

import type { BatchContent } from './types';

/** The KSeF subject types by role (ksef_api_service.py:15-20). */
export const KSEF_BATCH_ROLES = {
  seller: 'Subject1',
  buyer: 'Subject2',
  third_party: 'Subject3',
  authorized: 'SubjectAuthorized',
} as const;

/** b64 (ksef_api_service.py:38-43): base64 of the bytes, null when empty. */
export function b64(value: string | Uint8Array | null | undefined): string | null {
  if (!value || value.length === 0) {
    return null;
  }
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
  return Buffer.from(bytes).toString('base64');
}

/**
 * u64 (ksef_api_service.py:46-51): the bytes behind base64, null when empty.
 * Python's b64decode rejects invalid input; Buffer is lenient, as recorded in
 * the ledger.
 */
export function u64(value: string | Uint8Array | null | undefined): Uint8Array | null {
  if (!value || value.length === 0) {
    return null;
  }
  const text = typeof value === 'string' ? value : new TextDecoder().decode(value);
  return new Uint8Array(Buffer.from(text, 'base64'));
}

/**
 * pretty_json (ksef_api_service.py:54-55): json.dumps(value, indent=4). Python
 * escapes non-ASCII by default and JSON.stringify does not: only used for
 * debug logs, as recorded in the ledger.
 */
export function prettyJson(value: unknown): string {
  return JSON.stringify(value, null, 4) ?? String(value);
}

/** Odoo's naive datetime formatted for KSeF: %Y-%m-%dT%H:%M:%S.000Z (ksef_api_service.py:98-100). */
export function formatKsefRequestDate(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}.000Z`
  );
}

export interface KsefBatchExportInput {
  readonly dateFrom: Date;
  readonly dateTo: Date;
  readonly encryptedSymmetricKey: string;
  readonly initializationVector: string;
  /** Defaults to the buyer role, as download_batch_request does. */
  readonly subjectType?: string;
}

export interface KsefBatchExportPayload {
  readonly encryption: {
    readonly encryptedSymmetricKey: string;
    readonly initializationVector: string;
  };
  readonly filters: {
    readonly dateRange: {
      readonly dateType: 'PermanentStorage';
      readonly from: string;
      readonly to: string;
      readonly restrictToPermanentStorageHwmDate: true;
    };
    readonly subjectType: string;
  };
}

/** download_batch_request's JSON body (ksef_api_service.py:88-111). */
export function ksefBatchExportPayload(input: KsefBatchExportInput): KsefBatchExportPayload {
  return {
    encryption: {
      encryptedSymmetricKey: input.encryptedSymmetricKey,
      initializationVector: input.initializationVector,
    },
    filters: {
      dateRange: {
        dateType: 'PermanentStorage',
        from: formatKsefRequestDate(input.dateFrom),
        to: formatKsefRequestDate(input.dateTo),
        restrictToPermanentStorageHwmDate: true,
      },
      subjectType: input.subjectType ?? KSEF_BATCH_ROLES.buyer,
    },
  };
}

/** One part of the export package, as KSeF lists it (ksef_api_service.py:76-83). */
export interface KsefStatusPart {
  readonly partName: string;
  readonly ordinalNumber: number;
  readonly url: string;
  readonly method?: string | null;
}

export interface KsefBatchStatusAnswer extends BatchContent {
  readonly package?: {
    readonly parts?: readonly KsefStatusPart[];
  } | null;
}

/** The values Odoo creates for one part (ksef_api_service.py:76-83). */
export interface KsefBatchPartValues {
  readonly part_name: string;
  readonly part_number: number;
  readonly download_url: string;
  readonly download_method: string;
}

export interface KsefBatchStatusValues {
  readonly name: string;
  readonly content: KsefBatchStatusAnswer;
  readonly part_ids: readonly KsefBatchPartValues[];
}

function required<T>(value: T | undefined, key: string): T {
  if (value === undefined) {
    throw new Error(`Missing KSeF package part key: ${key}`);
  }
  return value;
}

/**
 * download_batch_status (ksef_api_service.py:70-86): the batch name and the
 * raw answer are kept, and each package part becomes a part to download,
 * with GET as the default HTTP method.
 */
export function ksefBatchStatusValues(
  name: string,
  answer: KsefBatchStatusAnswer,
): KsefBatchStatusValues {
  return {
    name,
    content: answer,
    part_ids: (answer.package?.parts ?? []).map((part) => ({
      part_name: required(part.partName, 'partName'),
      part_number: required(part.ordinalNumber, 'ordinalNumber'),
      download_url: required(part.url, 'url'),
      download_method: (part.method || 'GET').toUpperCase(),
    })),
  };
}
