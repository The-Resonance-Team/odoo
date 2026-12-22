/**
 * The failure the Facturae logic raises where Odoo raises `UserError` (or a
 * missing dictionary key raises `KeyError`). The message is Odoo's message.
 */
export class FacturaeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FacturaeError';
  }
}
