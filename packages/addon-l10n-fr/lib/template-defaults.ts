/**
 * Effective French chart-template defaults, merged along Odoo's parent chain.
 *
 * Odoo applies a template by walking `[None] + _get_parent_template(code)` and
 * updating each record's values in that order, so a child's field overrides its
 * parent's while unset fields stay inherited
 * (addons/account/models/chart_template.py:847-864, :1279-1286, :1369).
 *
 * Sources: addons/l10n_fr_account/models/template_fr.py,
 * template_fr_comp.py, template_fr_asso.py and the DOM/Monaco templates
 * template_gf.py, template_gp.py, template_mc.py, template_mq.py,
 * template_re.py and template_yt.py.
 */
import { FR_COMP_ACCOUNT_DEFAULTS } from './template-accounts';
import {
  FR_ACCOUNT_DEFAULTS,
  FR_COMPANY_DEFAULTS,
  FR_JOURNAL_DEFAULTS,
  FR_TEMPLATE_HEADERS,
} from './template-data';
import type {
  FrChartTemplateDefaults,
  FrTemplateCode,
  FrTemplateFieldValues,
  FrTemplateHeader,
} from './template-types';

/** The parent chain from the root template to `code` (Odoo's `_get_parent_template`). */
export function frTemplateInheritanceChain(code: FrTemplateCode): FrTemplateCode[] {
  const chain: FrTemplateCode[] = [];
  let current: FrTemplateCode | null = code;
  while (current) {
    chain.push(current);
    current = FR_TEMPLATE_HEADERS[current].parent;
  }
  return chain.reverse();
}

/** Merge field maps parent-first; a child key overrides a parent key field by field. */
function mergeFieldMaps(
  maps: readonly Readonly<Record<string, FrTemplateFieldValues>>[],
): Record<string, FrTemplateFieldValues> {
  const merged: Record<string, FrTemplateFieldValues> = {};
  for (const map of maps) {
    for (const [key, fields] of Object.entries(map)) {
      merged[key] = { ...merged[key], ...fields };
    }
  }
  return merged;
}

/** The effective header after `template_data.update(...)` along the chain. */
function effectiveHeader(code: FrTemplateCode): FrTemplateHeader {
  let header = FR_TEMPLATE_HEADERS[code];
  for (const current of frTemplateInheritanceChain(code)) {
    const own = FR_TEMPLATE_HEADERS[current];
    header = {
      code,
      name: own.name ?? header.name,
      parent: own.parent ?? header.parent,
      sequence: own.sequence ?? header.sequence,
      visible: own.visible ?? header.visible,
      codeDigits: own.codeDigits,
    };
  }
  return header;
}

/** All account defaults a template declares, its parents included. */
function accountDefaultsFor(code: FrTemplateCode): Record<string, FrTemplateFieldValues> {
  const maps: Record<string, FrTemplateFieldValues>[] = [];
  for (const current of frTemplateInheritanceChain(code)) {
    if (current === 'fr') maps.push(FR_ACCOUNT_DEFAULTS);
    if (current === 'fr_comp') maps.push(FR_COMP_ACCOUNT_DEFAULTS);
  }
  return mergeFieldMaps(maps);
}

/**
 * The chart-template defaults Odoo would apply for `code`: its own data merged
 * over every parent's, keyed by Odoo field name and xmlid.
 */
export function frChartTemplateDefaults(code: FrTemplateCode): FrChartTemplateDefaults {
  const chain = frTemplateInheritanceChain(code);
  return {
    template: effectiveHeader(code),
    company: mergeCompany(chain),
    accounts: accountDefaultsFor(code),
    journals: mergeFieldMaps(chain.map((current) => FR_JOURNAL_DEFAULTS[current] ?? {})),
  };
}

function mergeCompany(chain: readonly FrTemplateCode[]): FrTemplateFieldValues {
  const merged: Record<string, FrTemplateFieldValues[string]> = {};
  for (const current of chain) Object.assign(merged, FR_COMPANY_DEFAULTS[current]);
  return merged;
}

/**
 * `_deref_account_tags` override of the DOM/Monaco templates: they use
 * `fr_comp`'s tag mapping (template_gf.py:14-18, template_gp.py, template_mc.py,
 * template_mq.py, template_re.py, template_yt.py).
 */
export function derefAccountTagsTemplate(code: FrTemplateCode): FrTemplateCode {
  return code === 'gf' ||
    code === 'gp' ||
    code === 'mc' ||
    code === 'mq' ||
    code === 're' ||
    code === 'yt'
    ? 'fr_comp'
    : code;
}

/** The account search predicate of `_get_bank_fees_reco_account` (template_fr.py:46-54). */
export const BANK_FEES_RECO_ACCOUNT = {
  code: '627800',
  accountType: 'expense',
  name: 'Other expenses and commissions on services supplied',
} as const;

/** Whether an account row matches the French bank-fees reconciliation account. */
export function isBankFeesRecoAccount(account: {
  readonly code: string;
  readonly accountType: string;
  readonly name: string;
}): boolean {
  return (
    account.code === BANK_FEES_RECO_ACCOUNT.code &&
    account.accountType === BANK_FEES_RECO_ACCOUNT.accountType &&
    account.name === BANK_FEES_RECO_ACCOUNT.name
  );
}
