export interface ImportModuleUrlAction {
  type: 'ir.actions.act_url';
  target: 'self';
  url: string;
}

export interface ModuleOpenAction {
  domain: [string, string, readonly string[]][];
  name: string;
  view_mode: string;
  res_model: string;
  view_id: false;
  type: 'ir.actions.act_window';
}

/**
 * The action returned after an import
 * (addons/base_import_module/models/base_import_module.py:16-25): redirect
 * the web client to /odoo. The controller behind that URL is out of scope.
 */
export function importModuleUrlAction(): ImportModuleUrlAction {
  return { type: 'ir.actions.act_url', target: 'self', url: '/odoo' };
}

/**
 * The action opening the imported modules
 * (base_import_module.py:31-40), with the module names from the context.
 */
export function moduleOpenAction(moduleNames: readonly string[]): ModuleOpenAction {
  return {
    domain: [['name', 'in', moduleNames]],
    name: 'Modules',
    view_mode: 'list,form',
    res_model: 'ir.module.module',
    view_id: false,
    type: 'ir.actions.act_window',
  };
}
