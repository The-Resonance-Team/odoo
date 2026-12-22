// Pure port of the e-waybill error handling.
// Sources: odoo-old/addons/l10n_in_ewaybill/tools/ewaybill_api.py:18-45,
// models/l10n_in_ewaybill.py:457-474 and models/error_codes.py
// (Odoo 20 @ 67611077d3ee).
import errorCodes from './error-codes.json';

/** The government error code table (`ERROR_CODES`, error_codes.py:7-337). */
export const EWAYBILL_ERROR_CODES: Readonly<Record<string, string>> = errorCodes;

export interface EwaybillErrorEntry {
  code?: string | null;
  message?: string | null;
}

export interface EwaybillWarning {
  message?: unknown;
  messagePost?: boolean;
}

export interface EwaybillErrorResponse {
  error?: EwaybillErrorEntry[];
  odoo_warning?: EwaybillWarning[];
  [key: string]: unknown;
}

/**
 * `EWayBillError._find_missing_error_message` (ewaybill_api.py:33-37): the
 * government code's message, or the support fallback.
 */
export function findMissingErrorMessage(code: string | null | undefined): string {
  return (
    (code ? EWAYBILL_ERROR_CODES[code] : undefined) ||
    "We don't know the error message for this error code. Please contact support."
  );
}

/**
 * `EWayBillError._set_missing_error_message` (ewaybill_api.py:26-31): fill a
 * message for each error entry that has a code but no message. Like Odoo's
 * dict handling, the entries are changed in place.
 */
export function setMissingErrorMessage(response: EwaybillErrorResponse): EwaybillErrorResponse {
  for (const error of response.error ?? []) {
    if (error.code && !error.message) error.message = findMissingErrorMessage(error.code);
  }
  return response;
}

/**
 * `EWayBillError` (ewaybill_api.py:18-45): carries the government response,
 * its codes and the joined messages. `odoo_warning` defaults to an empty list
 * and `get_error_codes` requires an `error` list, as in Odoo.
 */
export class EWayBillError extends Error {
  readonly errorJson: EwaybillErrorResponse;
  readonly errorCodes: readonly (string | null)[];

  constructor(response: EwaybillErrorResponse) {
    const errorJson = setMissingErrorMessage(response);
    errorJson.odoo_warning ??= [];
    super(`E-Waybill request failed: ${JSON.stringify(errorJson)}`);
    this.name = 'EWayBillError';
    this.errorJson = errorJson;
    this.errorCodes = this.getErrorCodes();
  }

  /**
   * `get_all_error_message` (ewaybill_api.py:39-42): '[code] message' per
   * error, joined with '<br/>'.
   */
  getAllErrorMessage(): string {
    return (this.errorJson.error ?? [])
      .map((error) => `[${error.code ?? 'None'}] ${error.message ?? 'None'}`)
      .join('<br/>');
  }

  /**
   * `get_error_codes` (ewaybill_api.py:44-45): the codes in response order,
   * null when an entry has none. Odoo indexes `error_json['error']`; a
   * response without one throws here.
   */
  getErrorCodes(): readonly (string | null)[] {
    const errors = this.errorJson.error;
    if (!errors) throw new TypeError("E-Waybill error response has no 'error' list");
    return errors.map((error) => error.code ?? null);
  }
}

/**
 * `_handle_internal_warning_if_present` (l10n_in_ewaybill.py:457-466)
 * without the ORM side effects: takes `odoo_warning` out of the response and
 * says, per warning, whether Odoo posts it on the chatter
 * (`message_post`) or records it as a blocking error.
 */
export function takeInternalWarnings(
  response: EwaybillErrorResponse,
): { readonly message: unknown; readonly messagePost: boolean }[] {
  const warnings = response.odoo_warning ?? [];
  delete response.odoo_warning;
  return warnings.map((warning) => ({
    message: warning.message,
    messagePost: Boolean(warning.messagePost),
  }));
}

/**
 * `_handle_error`'s level decision (l10n_in_ewaybill.py:468-474): an
 * `access_error` (the portal is unreachable) is only a warning, anything else
 * is an error.
 */
export function errorBlockingLevel(error: Pick<EWayBillError, 'errorCodes'>): 'warning' | 'error' {
  return error.errorCodes.includes('access_error') ? 'warning' : 'error';
}
