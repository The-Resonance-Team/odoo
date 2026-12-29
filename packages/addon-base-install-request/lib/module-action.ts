// Pure port of base_install_request's ir.module.module action.
// Source: odoo-old/addons/base_install_request/models/ir_module_module.py
// (action_open_install_request:10-19) and views/ir_module_module_views.xml
// (the kanban button:9). Window action dispatch and view records stay with the
// caller.

/** The `ir.module.module` values `action_open_install_request` reads. */
export interface InstallRequestModule {
  readonly id: number;
  readonly shortdesc: string;
}

/** The window action returned by `action_open_install_request`. */
export interface InstallRequestAction {
  readonly type: 'ir.actions.act_window';
  readonly target: 'new';
  readonly name: string;
  readonly viewMode: 'form';
  readonly resModel: 'base.module.install.request';
  readonly context: { readonly default_module_id: number };
}

/**
 * `action_open_install_request` (ir_module_module.py:10-19): a new-target
 * form action on the request wizard, pre-filled with the module.
 */
export function buildInstallRequestAction(module: InstallRequestModule): InstallRequestAction {
  return {
    type: 'ir.actions.act_window',
    target: 'new',
    name: `Activation Request for ${module.shortdesc}`,
    viewMode: 'form',
    resModel: 'base.module.install.request',
    context: { default_module_id: module.id },
  };
}

/** The values the kanban "Request Access" button inspects. */
export interface RequestButtonValues {
  readonly state: string;
  /** `record.to_buy.raw_value`. */
  readonly toBuy: boolean;
  /** The current user belongs to `base.group_system`. */
  readonly isSystemUser: boolean;
}

/**
 * The button's visibility (ir_module_module_views.xml:9): uninstalled and not
 * purchasable modules, for users outside the Settings group.
 */
export function isInstallRequestVisible(values: RequestButtonValues): boolean {
  return values.state === 'uninstalled' && !values.toBuy && !values.isSystemUser;
}
