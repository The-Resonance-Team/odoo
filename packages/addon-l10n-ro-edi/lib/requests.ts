// Pure E-Factura request description of Odoo 20's l10n_ro_edi.
// Source: odoo-old/addons/l10n_ro_edi/models/utils.py
//   make_efactura_request          :19-66
//   _request_ciusro_send_invoice   :69-101 (params)
//   _request_ciusro_fetch_status  :103-136 (params)
//   _request_ciusro_download_answer :138-222 (params)
//   _request_ciusro_synchronize_invoices :224-288 (params)
//   _request_ciusro_xml_to_pdf     :290-300
//
// No HTTP is done here: the caller builds the request from these values and
// performs it. XML/JSON response parsing and ZIP extraction are gaps (see
// docs/diff/l10n-ro-edi.md).

export type EfacturaEndpoint =
  | 'upload'
  | 'uploadb2c'
  | 'stareMesaj'
  | 'descarcare'
  | 'listaMesajeFactura'
  | 'transformare';

export type EfacturaMethod = 'POST' | 'GET';

const ENDPOINT_METHODS: Readonly<Record<EfacturaEndpoint, EfacturaMethod>> = {
  upload: 'POST',
  uploadb2c: 'POST',
  transformare: 'POST',
  stareMesaj: 'GET',
  descarcare: 'GET',
  listaMesajeFactura: 'GET',
};

/** make_efactura_request method selection (utils.py:29-37). */
export function getEfacturaMethod(endpoint: string): EfacturaMethod | null {
  return ENDPOINT_METHODS[endpoint as EfacturaEndpoint] ?? null;
}

/**
 * make_efactura_request URL (utils.py:28-40): test or prod ANAF host, except
 * the PDF conversion which always uses the public web service.
 */
export function getEfacturaUrl(endpoint: string, testEnv: boolean): string {
  if (endpoint === 'transformare') {
    return 'https://webservicesp.anaf.ro/prod/FCTEL/rest/transformare/FACT1/DA';
  }
  return `https://api.anaf.ro/${testEnv ? 'test' : 'prod'}/FCTEL/rest/${endpoint}`;
}

export interface EfacturaRequest {
  readonly url: string;
  readonly method: EfacturaMethod;
  readonly headers: Readonly<Record<string, string>>;
}

export interface EfacturaRequestInput {
  readonly endpoint: string;
  readonly testEnv: boolean;
  readonly accessToken: string;
}

/**
 * make_efactura_request request values (utils.py:28-52): unknown endpoints are
 * refused, the XML body is the default content type and the PDF conversion
 * sends plain text.
 */
export function buildEfacturaRequest(
  input: EfacturaRequestInput,
): EfacturaRequest | { readonly error: string } {
  const method = getEfacturaMethod(input.endpoint);
  if (!method) {
    return { error: 'Unknown endpoint.' };
  }
  const headers: Record<string, string> = {
    'Content-Type': input.endpoint === 'transformare' ? 'text/plain' : 'application/xml',
    Authorization: `Bearer ${input.accessToken}`,
  };
  return { url: getEfacturaUrl(input.endpoint, input.testEnv), method, headers };
}

/**
 * _request_ciusro_send_invoice params (utils.py:82-86): UBL for an invoice,
 * CN for a credit note, and the company CIF without its RO prefix.
 */
export function buildSendInvoiceParams(
  moveType: string,
  companyVat: string,
): { standard: 'UBL' | 'CN'; cif: string } {
  return {
    standard: moveType === 'out_invoice' ? 'UBL' : 'CN',
    cif: companyVat.replaceAll('RO', ''),
  };
}

/** _request_ciusro_fetch_status params (utils.py:120-123). */
export function buildFetchStatusParams(keyLoading: string): { id_incarcare: string } {
  return { id_incarcare: keyLoading };
}

/** _request_ciusro_download_answer params (utils.py:187-190). */
export function buildDownloadAnswerParams(keyDownload: string): { id: string } {
  return { id: keyDownload };
}

/** _request_ciusro_synchronize_invoices params (utils.py:257-260). */
export function buildSynchronizeParams(
  nbDays: number,
  companyVat: string,
): { zile: number; cif: string } {
  return { zile: nbDays, cif: companyVat.replaceAll('RO', '') };
}

/** _request_ciusro_xml_to_pdf params (utils.py:296-299). */
export function buildXmlToPdfParams(): { standard: 'FACT1'; novld: 'DA' } {
  return { standard: 'FACT1', novld: 'DA' };
}

/**
 * make_efactura_request error responses (utils.py:54-64): the statuses with a
 * fixed message. 400 carries the ANAF JSON message instead, and any other
 * status returns the response content.
 */
export function getEfacturaStatusError(status: number): string | null {
  switch (status) {
    case 204:
      return 'You reached the limit of requests. Please try again later.';
    case 401:
      return 'Access token is unauthorized.';
    case 403:
      return 'Access token is forbidden.';
    case 500:
      return 'There is something wrong with the SPV. Please try again later.';
    default:
      return null;
  }
}

/**
 * make_efactura_request 400 branch (utils.py:57-59): the ANAF JSON message.
 * Odoo would raise on a missing key or invalid JSON; the port returns null.
 */
export function getEfacturaJsonError(body: unknown): string | null {
  if (body && typeof body === 'object' && 'message' in body) {
    return String((body as { message: unknown }).message);
  }
  return null;
}

/** Combined status decision; a 400 needs the parsed JSON body. */
export function getEfacturaResponseError(status: number, body?: unknown): string | null {
  if (status === 400) {
    return getEfacturaJsonError(body);
  }
  return getEfacturaStatusError(status);
}
