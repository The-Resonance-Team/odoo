// Pure ports of the MojEracun API planning values of Odoo 20.
// Source: odoo-old/addons/l10n_hr_edi/tools/api.py
//   _get_server_url                          :29-36
//   _make_request endpoints                  :46-63
//   _call_mer_service parameter building     :107-134
// and odoo-old/addons/l10n_hr_edi/models/res_company.py
//   _l10n_hr_mer_get_new_documents inbox handling :186-221
//
// No HTTP is ported: the functions decide the URL, endpoint and payload
// fields of a request.
import { MojEracunServiceError } from './errors';
import { pythonStr, pythonTruthy } from './python-compat';

export type MerConnectionMode = 'prod' | 'test' | 'demo';

/** _get_server_url (tools/api.py:29-36). The demo URL is literally '???'. */
export const MER_SERVER_URLS: Readonly<Record<MerConnectionMode, string>> = {
  prod: 'https://www.moj-eracun.hr',
  test: 'https://demo.moj-eracun.hr',
  demo: '???',
};

/** _get_server_url (tools/api.py:29-36): the URL for the company's mode. */
export function merServerUrl(mode: MerConnectionMode): string {
  return MER_SERVER_URLS[mode];
}

export type MerEndpointType =
  | 'send'
  | 'query_inbox'
  | 'receive'
  | 'update_status'
  | 'query_status_inbox'
  | 'query_status_outbox'
  | 'notify_import'
  | 'mark_paid'
  | 'reject'
  | 'fisc_outbox'
  | 'fisc_inbox';

/** The endpoint table of _make_request (tools/api.py:46-58). */
export const MER_ENDPOINTS: Readonly<Record<Exclude<MerEndpointType, 'notify_import'>, string>> = {
  send: '/apis/v2/send',
  query_inbox: '/apis/v2/queryInbox',
  receive: '/apis/v2/receive',
  update_status: '/apis/v2/UpdateDokumentProcessStatus',
  query_status_inbox: '/apis/v2/queryDocumentProcessStatusInbox',
  query_status_outbox: '/apis/v2/queryDocumentProcessStatusOutbox',
  mark_paid: '/api/fiscalization/markPaid',
  reject: '/api/fiscalization/reject',
  fisc_outbox: '/api/fiscalization/statusOutbox',
  fisc_inbox: '/api/fiscalization/statusInbox',
};

/**
 * _make_request endpoint selection (tools/api.py:59-61): notify_import embeds
 * the electronic id in the path; an unknown endpoint raises the service
 * error. The demo-mode block is decided by the caller.
 */
export function merEndpoint(type: MerEndpointType, electronicId?: string | number): string {
  if (type === 'notify_import') {
    if (electronicId === undefined) {
      throw new Error('notify_import requires an electronic id');
    }
    return `/apis/v2/notifyimport/${electronicId}`;
  }
  const endpoint = MER_ENDPOINTS[type];
  if (!endpoint) {
    throw new MojEracunServiceError('Invalid API endpoint');
  }
  return endpoint;
}

/** The res.company fields _call_mer_service sends with every request. */
export interface MerCredentials {
  readonly username?: string | null;
  readonly password?: string | null;
  readonly companyId?: string | null;
  readonly companyBu?: string | null;
  readonly softwareId?: string | null;
}

/**
 * _call_mer_service (tools/api.py:107-134): merge the credentials with the
 * endpoint parameters (parameters win) and drop every Python-falsy value.
 */
export function buildMerCallParams(
  credentials: MerCredentials,
  params?: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = {
    Username: credentials.username,
    Password: credentials.password,
    CompanyId: credentials.companyId,
    CompanyBu: credentials.companyBu,
    SoftwareId: credentials.softwareId,
    ...(params ?? {}),
  };
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(merged)) {
    if (pythonTruthy(value)) {
      result[key] = value;
    }
  }
  return result;
}

/** One inbox entry, reduced to the addendum fields Odoo fills. */
export interface MerInboxDocument {
  readonly merDocumentEid: string;
  readonly merDocumentStatus: string;
}

export type MerInboxParseResult =
  | { readonly documents: MerInboxDocument[] }
  | { readonly error: string };

function isValidDocument(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Boolean((value as Record<string, unknown>).ElectronicId) &&
    Boolean((value as Record<string, unknown>).StatusId)
  );
}

function toInboxDocuments(response: readonly Record<string, unknown>[]): MerInboxDocument[] {
  return response
    .map((document) => ({
      merDocumentEid: String(document.ElectronicId),
      merDocumentStatus: String(document.StatusId),
    }))
    .reverse();
}

/**
 * _l10n_hr_mer_get_new_documents inbox handling (res_company.py:186-221):
 * normalize the six response shapes into documents (reversed like Odoo's
 * [::-1]) or an error message. An empty list yields no documents. The caller
 * decides whether an error is logged (cron) or raised.
 */
export function parseMerInboxResponse(response: unknown, companyName: string): MerInboxParseResult {
  if (Array.isArray(response)) {
    if (response.length === 0) {
      return { documents: [] };
    }
    if (!response.every(isValidDocument)) {
      return {
        error: `Incorrect multiple document response format while querying inbox for company: ${companyName}: ${pythonStr(response)}`,
      };
    }
    return { documents: toInboxDocuments(response) };
  }
  if (typeof response === 'object' && response !== null) {
    if (!isValidDocument(response)) {
      return {
        error: `Incorrect single document response format while querying inbox for company: ${companyName}: ${pythonStr(response)}`,
      };
    }
    return { documents: toInboxDocuments([response]) };
  }
  return { error: `Incorrect response format while querying inbox for company: ${companyName}` };
}

export interface MerDocumentLimit {
  readonly documents: MerInboxDocument[];
  readonly needRetrigger: boolean;
}

/**
 * _l10n_hr_mer_get_new_documents (res_company.py:220-221): a batch larger
 * than the job count triggers another cron run and is cut to the count.
 */
export function limitMerDocuments(
  documents: readonly MerInboxDocument[],
  jobCount: number,
): MerDocumentLimit {
  return {
    documents: documents.slice(0, jobCount),
    needRetrigger: documents.length > jobCount,
  };
}

/**
 * _l10n_hr_mer_get_new_documents (res_company.py:223-226): only documents
 * whose electronic id is not already stored on an addendum are imported.
 */
export function filterNewMerDocuments(
  documents: readonly MerInboxDocument[],
  existingElectronicIds: ReadonlySet<string>,
): MerInboxDocument[] {
  return documents.filter((document) => !existingElectronicIds.has(document.merDocumentEid));
}

/**
 * _l10n_hr_mer_get_new_documents (res_company.py:229-230): the test-only
 * slice of the documents to import.
 */
export function sliceMerDocuments(
  documents: readonly MerInboxDocument[],
  slc?: readonly [number, number] | null,
): MerInboxDocument[] {
  return slc ? documents.slice(slc[0], slc[1]) : [...documents];
}
