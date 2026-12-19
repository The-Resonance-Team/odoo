// Shared vocabulary of the point_of_sale port. No Odoo behavior lives here.

/**
 * A record id of the caller's model. The port never looks it up nor reads the
 * record: ids are only compared for equality, like Odoo's recordset identity.
 */
export type OpaqueId = number | string;

/**
 * The result of a pure check. Odoo raises UserError/ValidationError; the port
 * returns the reason so the caller renders the translated message.
 */
export type CheckResult<Reason extends string = string> =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: Reason };
