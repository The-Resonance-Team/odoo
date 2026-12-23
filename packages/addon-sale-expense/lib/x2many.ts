// Odoo x2many commands as plain values, shared by the sale_expense ports.
// `Command.set(ids)` becomes a 'set' command and `Command.clear()` a 'clear'
// one; the ORM that applies them stays in the caller.

/** One element of an x2many write value. */
export type X2manyCommand =
  | { readonly operation: 'set'; readonly ids: readonly bigint[] }
  | { readonly operation: 'clear' };

export function setCommand(ids: readonly bigint[]): X2manyCommand {
  return { operation: 'set', ids };
}

export function clearCommand(): X2manyCommand {
  return { operation: 'clear' };
}
