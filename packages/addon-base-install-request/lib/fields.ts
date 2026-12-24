// Plain descriptions of the ORM fields the base_install_request wizards
// declare. Storage and records stay with the caller; these are the names,
// comodels, domains and computes a port needs.
// Source: odoo-old/addons/base_install_request/wizard/base_module_install_request.py
// (fields :14-22 and :76-83).

/** An Odoo domain: a list of (field, operator, value) leaves. */
export type FieldDomain = readonly (readonly [field: string, operator: string, value: unknown])[];

/** One wizard field, described without the ORM. */
export interface ModuleFieldDescription {
  readonly name: string;
  readonly comodel?: string;
  readonly type?: 'char' | 'html' | 'many2many';
  readonly string?: string;
  readonly required?: boolean;
  readonly readOnly?: boolean;
  readonly ondelete?: 'cascade';
  readonly domain?: FieldDomain;
  readonly compute?: string;
}

/** `module_id`'s domain on both wizards: only uninstalled modules. */
export const UNINSTALLED_MODULE_DOMAIN: FieldDomain = [['state', '=', 'uninstalled']];
