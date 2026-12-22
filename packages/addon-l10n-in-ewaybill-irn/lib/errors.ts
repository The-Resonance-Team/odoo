// IRN E-waybill error payloads and decisions.
//
// Source: odoo-old/addons/l10n_in_ewaybill_irn/models/l10n_in_ewaybill.py
// (Odoo 20 @ 67611077d3ee), the pure parts of `_get_edi_irn_number` and
// `_ewaybill_generate_by_irn`, with the EWayBillError container from
// odoo-old/addons/l10n_in_ewaybill/tools/ewaybill_api.py:16-40. HTTP calls,
// credentials and the ORM stay in the caller.

/** One entry of a government/EDI response `error` list. */
export interface EwaybillErrorEntry {
  code?: string | null;
  message?: string | null;
}

/** An `odoo_warning` entry: posted in the chatter when messagePost is set. */
export interface EwaybillWarning {
  message: string;
  messagePost?: boolean;
}

/** A raw EDI response: `error` is present only when the call failed. */
export interface EwaybillResponseJson {
  error?: EwaybillErrorEntry[];
  odoo_warning?: EwaybillWarning[];
  [key: string]: unknown;
}

/** A response that failed; EWayBillError always has an `error` list. */
export interface EwaybillErrorJson extends EwaybillResponseJson {
  error: EwaybillErrorEntry[];
}

/** `_get_edi_irn_number` waiting message (l10n_in_ewaybill.py:102-112). */
export const IRN_WAITING_MESSAGE = 'waiting for IRN generation to create E-waybill';

/**
 * `_ewaybill_generate_by_irn` missing-token message
 * (l10n_in_ewaybill.py:116-126), including Odoo's concatenation artifacts
 * (no space after the first period, "Ewaybilll").
 */
export const IRN_MISSING_TOKEN_MESSAGE =
  'Unable to send E-waybill by IRN.' +
  'Ensure GST Number set on company setting and EDI and Ewaybilll' +
  ' credentials are Verified.';

/** `EWayBillError._find_missing_error_message` fallback (ewaybill_api.py:31-35). */
export const UNKNOWN_ERROR_MESSAGE =
  "We don't know the error message for this error code. Please contact support.";

/** Python `"%s" % value`: None is rendered as 'None'. */
function pyStr(value: string | null | undefined): string {
  return value === null || value === undefined ? 'None' : value;
}

/**
 * `EWayBillError` (ewaybill_api.py:16-40): fills a missing message from an
 * error-code table, defaults `odoo_warning` to [], and exposes the codes and
 * the joined messages. The table is a parameter: l10n_in_ewaybill's
 * ERROR_CODES is the sibling addon's data and is not ported here.
 */
export class EWayBillError extends Error {
  readonly errorJson: EwaybillErrorJson;

  constructor(response: EwaybillErrorJson, errorMessages: Readonly<Record<string, string>> = {}) {
    const error = response.error.map((entry) =>
      entry.code && !entry.message
        ? { ...entry, message: errorMessages[entry.code] || UNKNOWN_ERROR_MESSAGE }
        : { ...entry },
    );
    const errorJson: EwaybillErrorJson = {
      ...response,
      error,
      odoo_warning: response.odoo_warning ?? [],
    };
    super(error.map((entry) => `[${pyStr(entry.code)}] ${pyStr(entry.message)}`).join('\n'));
    this.name = 'EWayBillError';
    this.errorJson = errorJson;
  }

  /** `error_codes`: the code of every error entry (None when absent). */
  get errorCodes(): (string | null)[] {
    return this.errorJson.error.map((entry) => entry.code ?? null);
  }

  /**
   * `get_all_error_message`: Markup("<br/>")-joined "[code] message" strings;
   * the rewrite returns the plain string.
   */
  getAllErrorMessage(): string {
    return this.errorJson.error
      .map((entry) => `[${pyStr(entry.code)}] ${pyStr(entry.message)}`)
      .join('<br/>');
  }
}

/** The error raised when the E-waybill token is missing (l10n_in_ewaybill.py:116-126). */
export function missingIrnTokenError(): EWayBillError {
  return new EWayBillError({ error: [{ code: '0', message: IRN_MISSING_TOKEN_MESSAGE }] });
}

/**
 * `_get_edi_irn_number` (l10n_in_ewaybill.py:102-112): the Irn of the stored
 * E-invoice response, or an EWayBillError waiting for IRN generation when the
 * response is empty. A non-empty response without Irn is a KeyError in Odoo;
 * this port throws a plain Error named 'Irn'.
 */
export function getEdiIrnNumber(
  responseJson: Record<string, unknown> | null | undefined,
): string | null {
  if (!responseJson || Object.keys(responseJson).length === 0) {
    throw new EWayBillError({ error: [{ code: 'waiting', message: IRN_WAITING_MESSAGE }] });
  }
  if (!('Irn' in responseJson)) {
    throw new Error('Irn');
  }
  const irn = responseJson.Irn;
  return irn === null || irn === undefined ? null : String(irn);
}

/** `_get_default_help_message` (l10n_in_ewaybill/models/l10n_in_ewaybill.py:310-318). */
export function defaultHelpMessage(status: string): string {
  return (
    `Somehow this E-waybill has been ${status} in the government portal before. ` +
    'You can verify by checking the details into the government ' +
    '(https://ewaybillgst.gov.in/Others/EBPrintnew.aspx)'
  );
}

/**
 * `_l10n_in_edi_get_iap_buy_credits_message`
 * (l10n_in/models/account_invoice.py:595-603). The IAP URL comes from the
 * `iap.account` environment and is a caller parameter; translations are not
 * ported.
 */
export function iapBuyCreditsMessage(url: string): string {
  return (
    '<p><b>You have insufficient credits to send this document!</b></p>' +
    `<p>Please buy more credits and retry:  <a href="${url}">Buy Credits</a></p>`
  );
}

/** Inputs of the `_ewaybill_generate_by_irn` error decision. */
export interface ClassifyEwaybillOptions {
  /** The stored E-invoice response, read when retrying get_ewaybill_by_irn. */
  irnResponseJson?: Record<string, unknown> | null;
  /** IAP credits URL for the no-credit warning. */
  creditsUrl?: string | null;
  /** Override of the help message; defaults to defaultHelpMessage. */
  helpMessage?: (status: string) => string;
}

/** What `_ewaybill_generate_by_irn` decides after a generate_ewaybill_by_irn call. */
export interface EwaybillByIrnClassification {
  errorCodes: (string | null)[];
  /** Warnings attached to the response Odoo keeps (the retry response). */
  warnings: EwaybillWarning[];
  /** When set, retry get_ewaybill_by_irn with these params. */
  retryGetByIrn: { irn: string | null } | null;
  /** The error Odoo raises, carrying the warnings of `warnings`; null when it continues. */
  raiseError: EWayBillError | null;
}

/**
 * `_ewaybill_generate_by_irn` (l10n_in_ewaybill.py:114-152) after the HTTP
 * call:
 * - no error: nothing to do;
 * - 'no-credit': add the IAP credits warning;
 * - '4002' or '4026' (IRN already generated after a portal timeout): retry
 *   get_ewaybill_by_irn with the E-invoice IRN and add the "already generated"
 *   help warning; Odoo replaces the response, so the no-credit warning is
 *   dropped in that case;
 * - otherwise raise EWayBillError.
 * The retried response is checked by the caller (`raiseError` is null here).
 */
export function classifyEwaybillByIrnResponse(
  response: EwaybillResponseJson,
  options: ClassifyEwaybillOptions = {},
): EwaybillByIrnClassification {
  const errorCodes = (response.error ?? []).map((entry) => entry.code ?? null);
  if (errorCodes.length === 0) {
    return { errorCodes, warnings: [], retryGetByIrn: null, raiseError: null };
  }
  if (errorCodes.includes('4002') || errorCodes.includes('4026')) {
    return {
      errorCodes,
      warnings: [
        {
          message: (options.helpMessage ?? defaultHelpMessage)('generated'),
          messagePost: true,
        },
      ],
      retryGetByIrn: { irn: getEdiIrnNumber(options.irnResponseJson) },
      raiseError: null,
    };
  }
  const warnings: EwaybillWarning[] = [];
  if (errorCodes.includes('no-credit')) {
    warnings.push({ message: iapBuyCreditsMessage(options.creditsUrl ?? '') });
  }
  return {
    errorCodes,
    warnings,
    retryGetByIrn: null,
    raiseError: new EWayBillError({
      ...response,
      error: response.error ?? [],
      odoo_warning: [...(response.odoo_warning ?? []), ...warnings],
    }),
  };
}
