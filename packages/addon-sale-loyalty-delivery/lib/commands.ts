// Odoo fields.Command tuples as plain values (odoo/fields.py).

export type Id = bigint | number | string;

/** Command.create(values) */
export type CreateCommand = readonly [0, 0, Readonly<Record<string, unknown>>];
/** Command.link(id) */
export type LinkCommand = readonly [4, Id];
/** Command.clear() */
export type ClearCommand = readonly [5];

export function createCommand(values: Readonly<Record<string, unknown>>): CreateCommand {
  return [0, 0, { ...values }];
}

export function linkCommand(id: Id): LinkCommand {
  return [4, id];
}

export function clearCommand(): ClearCommand {
  return [5];
}
