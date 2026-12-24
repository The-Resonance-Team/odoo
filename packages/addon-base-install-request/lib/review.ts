// Pure port of base_install_request's module activation review.
// Source: odoo-old/addons/base_install_request/wizard/base_module_install_request.py
// (:71-111) and data/mail_templates_module_install.xml (:4, :8).
// Recordsets, the SQL upstream closure, QWeb rendering and the installation
// itself stay with the caller.

import { InstallRequestError } from './errors';
import { UNINSTALLED_MODULE_DOMAIN, type ModuleFieldDescription } from './fields';

/** The `ir.module.module` values the review reads. */
export interface ReviewModuleRef {
  readonly id: number;
  readonly state: string;
  readonly application: boolean;
}

/**
 * `ir.module.module.upstream_dependencies()` as plain records: the transitive
 * upstream closure, excluding modules in installed, uninstallable or
 * to-remove state and the module itself.
 */
export type UpstreamDependencies = (module: ReviewModuleRef) => readonly ReviewModuleRef[];

export const NO_MODULE_SELECTED = 'No module selected.';
export const MODULE_ALREADY_INSTALLED = 'The module is already installed.';

/** `base.module.install.review` fields (:76-83). */
export const INSTALL_REVIEW_FIELDS: readonly ModuleFieldDescription[] = [
  {
    name: 'module_id',
    comodel: 'ir.module.module',
    string: 'Module',
    required: true,
    domain: UNINSTALLED_MODULE_DOMAIN,
    ondelete: 'cascade',
    readOnly: true,
  },
  {
    name: 'module_ids',
    comodel: 'ir.module.module',
    type: 'many2many',
    string: 'Depending Apps',
    compute: '_compute_modules_description',
  },
  { name: 'modules_description', type: 'html', compute: '_compute_modules_description' },
];

/**
 * `_get_depending_apps` (:93-103): the module itself plus its application
 * dependencies, then every dependency's upstream closure. Recordset union
 * keeps first occurrence order, which the port reproduces.
 */
export function collectDependingApps(
  module: ReviewModuleRef | null | undefined,
  upstreamDependencies: UpstreamDependencies,
): ReviewModuleRef[] {
  if (!module) {
    throw new InstallRequestError(NO_MODULE_SELECTED);
  }
  if (module.state === 'installed') {
    throw new InstallRequestError(MODULE_ALREADY_INSTALLED);
  }
  const dependencies = upstreamDependencies(module);
  const apps = new Map<number, ReviewModuleRef>();
  const add = (candidate: ReviewModuleRef) => {
    if (!apps.has(candidate.id)) {
      apps.set(candidate.id, candidate);
    }
  };
  add(module);
  for (const dependency of dependencies) {
    if (dependency.application) {
      add(dependency);
    }
  }
  for (const dependency of dependencies) {
    for (const upstream of upstreamDependencies(dependency)) {
      add(upstream);
    }
  }
  return [...apps.values()];
}

/** `_compute_modules_description` (:85-91) and the template's app check. */
export interface ReviewDescriptionPlan {
  /** The (6, 0, ids) command for `module_ids`. */
  readonly module_ids: readonly [6, 0, readonly number[]];
  readonly apps: readonly ReviewModuleRef[];
  /** `any(app.application for app in apps)` (mail_templates_module_install.xml:4). */
  readonly show_apps_section: boolean;
}

export function planReviewDescription(
  module: ReviewModuleRef | null | undefined,
  upstreamDependencies: UpstreamDependencies,
): ReviewDescriptionPlan {
  const apps = collectDependingApps(module, upstreamDependencies);
  return {
    module_ids: [6, 0, apps.map((app) => app.id)],
    apps,
    show_apps_section: apps.some((app) => app.application),
  };
}

/** The home action `action_install_module` returns (:105-111). */
export interface InstallModuleAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'home';
}

export function buildInstallModuleAction(): InstallModuleAction {
  return { type: 'ir.actions.client', tag: 'home' };
}
