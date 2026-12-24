/** Error-page decisions from http_routing's ir.http override. */

/**
 * Plain descriptor of an exception. `qweb` is only read when the key is
 * present (`hasattr(exception, 'qweb')`); `type` selects Odoo's isinstance
 * branches.
 */
export type ExceptionLike = {
  type: 'user' | 'http' | 'other';
  /** UserError.http_status */
  httpStatus?: number;
  /** HTTPException.code */
  code?: number;
  /** HTTPException.description */
  description?: string | null;
  /** UserError.args[0] */
  message?: unknown;
  qweb?: { path?: string | null } | null;
};

export type ExceptionCodeValues = {
  code: number;
  statusCode: number;
  statusMessage: string;
  errorMessage?: unknown;
  qwebException?: { path?: string | null } | null;
};

/**
 * `_get_exception_code_values`: 500 by default, the UserError http status or
 * the HTTP exception code, a QWeb exception's template, and a 404 turned into
 * 500 when the QWeb error has a path (the failure came from a t-call, not the
 * requested page). The status text table belongs to the HTTP layer; pass it
 * when available.
 */
export function exceptionCodeValues(
  exception: ExceptionLike,
  statusMessages: Readonly<Record<number, string>> = {},
): ExceptionCodeValues {
  let code = 500;
  const values: ExceptionCodeValues = { code, statusCode: code, statusMessage: '' };
  if (exception.type === 'user') {
    code = exception.httpStatus ?? 500;
    values.errorMessage = exception.message;
  } else if (exception.type === 'http') {
    code = exception.code ?? 500;
    values.errorMessage = exception.description;
  }
  if ('qweb' in exception) {
    values.qwebException = exception.qweb ?? null;
    if (code === 404 && exception.qweb?.path) {
      code = 500;
    }
  }
  values.code = code;
  values.statusCode = code;
  values.statusMessage = statusMessages[code] ?? '';
  return values;
}

/** `_handle_error` only renders the frontend page for an HTTP exception. */
export function shouldHandleFrontendError(isFrontend: boolean, isHttpException: boolean): boolean {
  return isFrontend && isHttpException;
}

/** `_get_error_html`'s template name for a status code. */
export function errorTemplateName(code: number | string): string {
  return `http_routing.${code}`;
}

/** `_get_error_html`'s 4xx fallback template, or null outside 4xx. */
export function errorFallbackTemplateName(code: number | string): string | null {
  return String(code).startsWith('4') ? 'http_routing.4xx' : null;
}

/** Template used when rendering the error page itself fails. */
export const HTTP_ERROR_TEMPLATE = 'http_routing.http_error';

/** Status code of the last-resort error page. */
export const HTTP_ERROR_FALLBACK_CODE = 418;
