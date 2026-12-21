/**
 * ir.module.module state selection (odoo/addons/base/models/ir_module.py:
 * 144-151). l10n_eg compares module states when it decides whether to offer
 * the EDI activation or the settings action.
 */
export const EG_MODULE_STATES = [
  'uninstallable',
  'uninstalled',
  'installed',
  'to upgrade',
  'to remove',
  'to install',
] as const;

export type EgModuleState = (typeof EG_MODULE_STATES)[number];
