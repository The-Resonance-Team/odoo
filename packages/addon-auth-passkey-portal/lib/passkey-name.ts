/**
 * Both portal passkey interactions accept a name only when it is non-empty:
 * `if (name.length > 0)`. Odoo does not trim, so a whitespace-only name is
 * accepted; the port keeps that behavior.
 */
export function isPasskeyNameValid(name: string): boolean {
  return name.length > 0;
}
