/** Raised like Odoo's UserError from the module activation review. */
export class InstallRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InstallRequestError';
  }
}
