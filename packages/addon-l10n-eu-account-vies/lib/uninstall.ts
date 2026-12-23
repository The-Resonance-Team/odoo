// The data change of the module uninstall hook.
//
// Source: odoo-old/addons/l10n_eu_account_vies/__init__.py
// (Odoo 20 @ 67611077d3ee).

import type { DomainLeaf } from './fiscal-position';

export interface ViesUninstallPlan {
  /** `res.company.search` domain: every company that enabled the check. */
  domain: DomainLeaf[];
  /** Values written on the matched companies. */
  values: { vat_check_vies: boolean };
}

/**
 * `uninstall_hook` (__init__.py:5-7): disable `vat_check_vies` for all
 * companies when the module is uninstalled.
 */
export function viesUninstallPlan(): ViesUninstallPlan {
  return {
    domain: [['vat_check_vies', '=', true]],
    values: { vat_check_vies: false },
  };
}
