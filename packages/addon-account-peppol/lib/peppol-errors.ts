// Pure ports of the Odoo 20 account_peppol Peppol error selection and rendering.
// Sources:
//   odoo-old/addons/account_peppol/exceptions.py:101-171
//     (_get_translation_lambda_message, get_peppol_error_message,
//      get_exception_message, get_ebms_message)
//   odoo-old/addons/account_peppol/tools/peppol_errors.py:63-92
//     (_format_wrong_exempted_taxes, _humanize_error_line, render_peppol_errors)
//   odoo-old/odoo/tools/i18n.py:25-56 (format_list, English list style)
// The env, the translations, the ORM records and the tax HTML links are the
// caller's; the functions handle plain values.

import {
  EBMS_EXCEPTION_MESSAGES,
  PEPPOL_ERROR_MESSAGES,
  STANDARD_EXCEPTION_ALLOWED_MESSAGES,
  STANDARD_EXCEPTION_MESSAGES,
  type MessageTemplate,
} from './peppol-error-codes';

export interface PeppolErrorVals {
  readonly code?: number | string;
  readonly ebms_code?: number | string;
  readonly args?: readonly string[];
  readonly message?: string;
  readonly subject?: string;
  readonly data?: {
    readonly context?: PeppolErrorVals;
    readonly message?: string;
  };
}

export type PeppolErrorSource = 'ebms' | 'standard' | 'raw';

export interface PeppolErrorMessage {
  /** Odoo renders error_vals['code'] in the header even for ebMS errors. */
  readonly code: number | string | undefined;
  readonly subject: string;
  readonly message: string;
  readonly source: PeppolErrorSource;
}

/** Fill Odoo's %s slots; missing arguments become '<unknown>' (exceptions.py:101-114). */
export function formatMessageTemplate(
  template: MessageTemplate,
  args: readonly string[] = [],
): string {
  let index = 0;
  return template.text.replaceAll('%s', () => args[index++] ?? '<unknown>');
}

/**
 * _get_translation_lambda_message (exceptions.py:101-114): no-argument messages
 * ignore the payload; a matching argument count is passed through; otherwise
 * every expected argument is replaced by '<unknown>' to avoid a crash.
 */
export function getTranslationLambdaMessage(
  template: MessageTemplate,
  args: readonly string[] = [],
): string {
  if (template.arity === 0) {
    return template.text;
  }
  if (template.arity === args.length) {
    return formatMessageTemplate(template, args);
  }
  return formatMessageTemplate(
    template,
    Array.from({ length: template.arity }, () => '<unknown>'),
  );
}

/**
 * get_exception_message (exceptions.py:147-159): the standard IAP message of a
 * code, or an 'Unknown Peppol Error' fallback. Odoo interpolates the Python
 * dict; the port interpolates its JSON form.
 */
export function getExceptionMessage(errorVals: PeppolErrorVals): string {
  const code = Number(errorVals.code);
  const template = STANDARD_EXCEPTION_MESSAGES[code];
  if (!template) {
    return `Unknown Peppol Error: ${JSON.stringify(errorVals)}`;
  }
  return getTranslationLambdaMessage(template, errorVals.args ?? []);
}

/**
 * get_ebms_message (exceptions.py:162-171): the ebMS standard message of a
 * code, or an 'Unknown Peppol Error' fallback. Odoo requires 'args' here.
 */
export function getEbmsMessage(errorVals: PeppolErrorVals): string {
  const code = Number(errorVals.ebms_code);
  const template = EBMS_EXCEPTION_MESSAGES[code];
  if (!template) {
    return `Unknown Peppol Error: ${JSON.stringify(errorVals)}`;
  }
  return getTranslationLambdaMessage(template, errorVals.args ?? []);
}

/**
 * get_peppol_error_message (exceptions.py:117-144): a JSON-RPC context wraps
 * the real values; a non-general ebMS code wins; a standard code wins unless
 * it is one of the allowed full messages (105, 106); otherwise the IAP message
 * itself is used, defaulting to 'Not able to retrieve error message'.
 */
export function getPeppolErrorMessage(errorVals: PeppolErrorVals): PeppolErrorMessage {
  const vals = errorVals.data?.context ?? errorVals;
  const code = vals.code;
  let source: PeppolErrorSource = 'raw';
  let message: string;
  if (vals.ebms_code !== undefined && vals.ebms_code !== null && Number(vals.ebms_code) !== 4) {
    source = 'ebms';
    message = getEbmsMessage(vals);
  } else if (
    code !== undefined &&
    code !== null &&
    code !== '' &&
    !STANDARD_EXCEPTION_ALLOWED_MESSAGES.includes(Number(code))
  ) {
    source = 'standard';
    message = getExceptionMessage(vals);
  } else {
    message = vals.message ?? 'Not able to retrieve error message';
  }
  return { code, subject: vals.subject ?? '', message, source };
}

/**
 * The markup of get_peppol_error_message (exceptions.py:138-144), without the
 * translated 'Peppol Error' label (the caller's) and without the rendered
 * error list (see renderPeppolErrors).
 */
export function formatPeppolErrorHeader(error: PeppolErrorMessage, label = 'Peppol Error'): string {
  return `${label} [code=${String(error.code)}] : <strong>${error.subject}</strong>`;
}

/**
 * _format_wrong_exempted_taxes (tools/peppol_errors.py:63-72): the taxes whose
 * category differs from the required one while their exemption reason matches
 * it (dash or underscore form), rendered by their HTML links and joined with
 * ', '. The tax records and their links are the caller's.
 */
export interface TaxCategoryRef {
  readonly ublCiiTaxCategoryCode?: string | null;
  readonly ublCiiTaxExemptionReasonCode?: string | null;
  readonly htmlLink?: string;
}

export function formatWrongExemptedTaxes(
  taxes: readonly TaxCategoryRef[],
  category: string,
  reason: string,
): string {
  const reasonCodes = new Set([reason, reason.replaceAll('-', '_')]);
  return taxes
    .filter(
      (tax) =>
        tax.ublCiiTaxCategoryCode !== undefined &&
        tax.ublCiiTaxCategoryCode !== category &&
        tax.ublCiiTaxExemptionReasonCode != null &&
        reasonCodes.has(tax.ublCiiTaxExemptionReasonCode),
    )
    .map((tax) => tax.htmlLink ?? '')
    .join(', ');
}

/** The P0105 message body (tools/peppol_errors.py:9-14) given its tax links. */
export function formatPeppolTaxCategoryError(taxesHtml: string): string {
  return (
    `For tax(es) ${taxesHtml}: Tax Category 'O' must be used when the exemption ` +
    "reason code is 'VATEX-EU-O'. You can change this in the Advanced Options " +
    'of the tax configuration.'
  );
}

/**
 * _humanize_error_line (tools/peppol_errors.py:75-79): a known bracket code is
 * replaced by its message; anything else is returned unchanged. P0105 needs
 * the move's taxes, supplied by the caller through overrides.
 */
export function humanizeErrorLine(
  rawLine: string,
  overrides: Readonly<Record<string, string>> = {},
): string {
  for (const [code, message] of Object.entries(PEPPOL_ERROR_MESSAGES)) {
    if (rawLine.includes(`[${code}]`)) {
      return message;
    }
  }
  for (const [code, message] of Object.entries(overrides)) {
    if (rawLine.includes(`[${code}]`)) {
      return message;
    }
  }
  return rawLine;
}

export interface RenderPeppolErrorsOptions {
  /** Supplied when the caller has a move: enables the per-line list. */
  readonly humanize?: (line: string) => string;
}

/**
 * render_peppol_errors (tools/peppol_errors.py:82-92): with a move, the lines
 * starting with '[' become a humanized bullet list; otherwise the whole raw
 * message is one bullet.
 */
export function renderPeppolErrors(
  rawMessage: string,
  options: RenderPeppolErrorsOptions = {},
): string {
  if (options.humanize) {
    const errorLines = rawMessage.split('\n').filter((line) => line.startsWith('['));
    if (errorLines.length) {
      const items = errorLines.map((line) => `<li>${options.humanize!(line)}</li>`).join('');
      return `<ul class="mb-0">${items}</ul>`;
    }
  }
  return `<ul class="mb-0"><li>${rawMessage}</li></ul>`;
}

/**
 * format_list (odoo/tools/i18n.py:25-56) in the English 'standard' style:
 * 'a', 'a and b', 'a, b, and c'. Other locales are the caller's.
 */
export function formatList(items: readonly string[]): string {
  if (items.length === 0) {
    return '';
  }
  if (items.length === 1) {
    return items[0] ?? '';
  }
  if (items.length === 2) {
    return `${items[0]} and ${items[1]}`;
  }
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}
