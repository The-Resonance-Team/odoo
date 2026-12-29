import { describe, expect, test } from 'bun:test';

import {
  buildInstallModuleAction,
  collectDependingApps,
  INSTALL_REVIEW_FIELDS,
  InstallRequestError,
  MODULE_ALREADY_INSTALLED,
  NO_MODULE_SELECTED,
  planReviewDescription,
  type ReviewModuleRef,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_install_request/wizard/base_module_install_request.py
//   fields :76-83, _compute_modules_description :85-91, _get_depending_apps :93-103,
//   action_install_module :105-111.

const account: ReviewModuleRef = { id: 1, state: 'uninstalled', application: false };
const mail: ReviewModuleRef = { id: 2, state: 'uninstalled', application: true };
const tools: ReviewModuleRef = { id: 3, state: 'uninstalled', application: false };
const base: ReviewModuleRef = { id: 4, state: 'uninstalled', application: true };
const web: ReviewModuleRef = { id: 5, state: 'uninstalled', application: false };

const upstream = (node: ReviewModuleRef): readonly ReviewModuleRef[] => {
  switch (node.id) {
    case 1:
      return [mail, tools];
    case 2:
      return [base];
    case 3:
      return [base, web];
    default:
      return [];
  }
};

describe('collectDependingApps', () => {
  test('keeps the account, its application dependencies and every upstream dependency', () => {
    // account | deps.filtered(application) -> [1, 2]; then dep 2 upstream -> 4
    // and dep 3 upstream -> 4, 5: [1, 2, 4, 5].
    expect(collectDependingApps(account, upstream).map((app) => app.id)).toEqual([1, 2, 4, 5]);
  });

  test('a dependency that is not an application is only reached through its upstream closure', () => {
    const apps = collectDependingApps(account, upstream);
    expect(apps.some((app) => app.id === tools.id)).toBe(false);
    expect(apps.some((app) => app.id === web.id)).toBe(true);
  });

  test('no account selected raises', () => {
    expect(() => collectDependingApps(null, upstream)).toThrow(InstallRequestError);
    expect(() => collectDependingApps(null, upstream)).toThrow(NO_MODULE_SELECTED);
  });

  test('an installed account raises', () => {
    expect(() => collectDependingApps({ ...account, state: 'installed' }, upstream)).toThrow(
      MODULE_ALREADY_INSTALLED,
    );
  });
});

describe('planReviewDescription', () => {
  test('sets the depending apps and shows the apps section', () => {
    expect(planReviewDescription(account, upstream)).toEqual({
      module_ids: [6, 0, [1, 2, 4, 5]],
      apps: [account, mail, base, web],
      show_apps_section: true,
    });
  });

  test('hides the apps section when no app is an application', () => {
    const graph = (node: ReviewModuleRef) => (node.id === 1 ? [tools] : []);
    const plan = planReviewDescription(account, graph);
    expect(plan.show_apps_section).toBe(false);
    expect(plan.module_ids).toEqual([6, 0, [1]]);
  });
});

test('INSTALL_REVIEW_FIELDS describes the review wizard fields', () => {
  expect(INSTALL_REVIEW_FIELDS.map((field) => field.name)).toEqual([
    'module_id',
    'module_ids',
    'modules_description',
  ]);
  expect(INSTALL_REVIEW_FIELDS[0].domain).toEqual([['state', '=', 'uninstalled']]);
  expect(INSTALL_REVIEW_FIELDS[1].compute).toBe('_compute_modules_description');
});

test('action_install_module returns the home action', () => {
  expect(buildInstallModuleAction()).toEqual({ type: 'ir.actions.client', tag: 'home' });
});
