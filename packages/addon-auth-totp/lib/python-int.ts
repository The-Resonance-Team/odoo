// Private helper for the Python int() calls of auth_totp:
//   models/ir_http.py:14             int(re.sub(r"\s", "", credential["token"]))
//   controllers/home.py:49           int(re.sub(r"\s", "", kwargs['totp_token']))
//   wizard/auth_totp_wizard.py:60    int(compress(self.env.context.get('code', '')))
//
// Odoo parses decimal integers: an optional sign, then digits that may be
// separated by single underscores (CPython's grammar). Unicode decimal digits,
// which int() also accepts, are a documented gap of the port.

const PYTHON_DECIMAL_INTEGER = /^[+-]?\d(?:_?\d)*$/;

/** Python int() for ASCII decimal strings, or null where int() raises. */
export function parsePythonInt(value: string): number | null {
  if (!PYTHON_DECIMAL_INTEGER.test(value)) {
    return null;
  }
  return Number(value.replace(/_/g, ''));
}
