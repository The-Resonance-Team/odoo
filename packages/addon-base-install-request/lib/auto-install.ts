// Pure port of base_install_request's post-init productivity apps hook.
// Source: odoo-old/addons/base_install_request/__init__.py (:10-21).
// The search, sudo and button_install stay with the caller.

/** The config key the hook checks (:11). */
export const PRODUCTIVITY_APPS_CONFIG = 'default_productivity_apps';

/** The modules the hook installs, in Odoo's order (:14-19). */
export const PRODUCTIVITY_APP_NAMES = [
  // Community
  'hr',
  'mass_mailing',
  'project',
  'survey',
  // Enterprise
  'appointment',
  'knowledge',
  'planning',
  'sign',
] as const;

/** A module name and state, as the search reads them. */
export interface ModuleNameState {
  readonly name: string;
  readonly state: string;
}

/** The search domain of `_auto_install_apps` (:13-20). */
export function autoInstallDomain(): readonly (readonly [string, string, unknown])[] {
  return [
    ['name', 'in', [...PRODUCTIVITY_APP_NAMES]],
    ['state', '=', 'uninstalled'],
  ];
}

/**
 * `_auto_install_apps` (:10-21): nothing unless `default_productivity_apps`
 * is set, otherwise the uninstalled productivity apps among the given
 * modules.
 */
export function selectAutoInstallModules<T extends ModuleNameState>(
  enabled: boolean,
  modules: readonly T[],
): T[] {
  if (!enabled) {
    return [];
  }
  return modules.filter(
    (module) =>
      (PRODUCTIVITY_APP_NAMES as readonly string[]).includes(module.name) &&
      module.state === 'uninstalled',
  );
}
