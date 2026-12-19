/**
 * Error types mirroring the Odoo exceptions raised by base_import_module.
 *
 * Odoo raises `UserError` for invalid archives and manifests and
 * `AccessError` for a non-admin import
 * (addons/base_import_module/models/ir_module.py:326-331).
 */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserError';
  }
}

export class AccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccessError';
  }
}

/**
 * `_import_zipfile` refuses a non-admin caller before reading the archive
 * (ir_module.py:326-328).
 */
export function checkImportModuleAccess(isAdmin: boolean): void {
  if (!isAdmin) {
    throw new AccessError('Only administrators can install data modules.');
  }
}
