// Odoo 20 source: addons/pos_bancontact_pay/errors/exceptions.py and errors/http.py.

export class BancontactSignatureValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BancontactSignatureValidationError';
  }
}

export type BancontactHttpErrorKind =
  | 'MissingError'
  | 'AccessDenied'
  | 'AccessError'
  | 'UserError'
  | 'ValidationError';

export type BancontactHttpError = {
  status: number;
  code: string | null;
  kind: BancontactHttpErrorKind;
  message: string;
};

export const HTTP_ERRORS: Record<number, { message: string; kind: BancontactHttpErrorKind }> = {
  400: {
    message: 'The action could not be completed. Please try again or contact support.',
    kind: 'MissingError',
  },
  401: {
    message: 'Authentication with Bancontact failed. Please verify your API key.',
    kind: 'AccessDenied',
  },
  403: {
    message: 'Access denied. Please check your Bancontact permissions.',
    kind: 'AccessDenied',
  },
  404: {
    message:
      'Merchant profile not found on Bancontact. Please check your Payment Profile ID (ppid).',
    kind: 'UserError',
  },
  422: {
    message: 'Unable to process the request. Please verify your configuration or try again later.',
    kind: 'ValidationError',
  },
  429: {
    message: 'Rate limit reached with Bancontact. Please wait and try again.',
    kind: 'AccessDenied',
  },
  500: {
    message: 'Bancontact is currently unavailable. Please try again later.',
    kind: 'AccessError',
  },
  503: {
    message: 'Bancontact is currently unavailable. Please try again later.',
    kind: 'AccessError',
  },
};

export function formatBancontactHttpError(
  status: number,
  code: string | null,
  baseMessage: string,
): string {
  let msg = `${baseMessage} (ERR: ${status}`;
  if (code) {
    msg += ` - ${code}`;
  }
  msg += ')';
  return msg;
}

export function resolveBancontactHttpError(
  status: number,
  body: unknown,
  extraErrors: Record<number, { message: string; kind: BancontactHttpErrorKind }> = {},
): BancontactHttpError | null {
  const errors = { ...HTTP_ERRORS, ...extraErrors };
  const mapped = errors[status];
  if (!mapped) return null;
  const code =
    body &&
    typeof body === 'object' &&
    'code' in body &&
    typeof (body as { code: unknown }).code === 'string'
      ? ((body as { code: string }).code as string)
      : null;
  return {
    status,
    code,
    kind: mapped.kind,
    message: formatBancontactHttpError(status, code, mapped.message),
  };
}
