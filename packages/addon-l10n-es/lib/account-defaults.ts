/**
 * Spanish chart-template account defaults, ported from Odoo 20's l10n_es
 * template_es_common.py and template_es_full.py. Depreciation and stock
 * accounts are wired per account; the template loader stays in the database
 * layer.
 */
import { esChartParentChain, type EsTemplateFieldValues } from './chart-template';

/**
 * `_get_es_common_account_account` (l10n_es/models/template_es_common.py:53-127):
 * each asset account's depreciation and expense accounts, plus the stock
 * account's expense and variation accounts. Odoo keys are template xmlids;
 * field names are camelCase of Odoo's snake_case names.
 */
export const ES_COMMON_ACCOUNT_DEFAULTS: Readonly<Record<string, EsTemplateFieldValues>> = {
  account_common_200: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2800',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_680' },
  },
  account_common_201: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2800',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_680' },
  },
  account_common_202: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2800',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_682' },
  },
  account_common_203: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2800',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_682' },
  },
  account_common_205: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2800',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_682' },
  },
  account_common_206: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2800',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_682' },
  },
  account_common_209: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2800',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_682' },
  },
  account_common_211: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2811',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_681' },
  },
  account_common_212: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2812',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_681' },
  },
  account_common_213: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2813',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_681' },
  },
  account_common_214: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2814',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_681' },
  },
  account_common_215: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2815',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_681' },
  },
  account_common_216: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2816',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_681' },
  },
  account_common_217: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2817',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_681' },
  },
  account_common_218: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2818',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_681' },
  },
  account_common_219: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2819',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_681' },
  },
  account_common_221: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_282',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_682' },
  },
  account_common_310: {
    accountStockExpenseId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_601' },
    accountStockVariationId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_611' },
  },
};

/**
 * `_get_es_full_account_account` (template_es_full.py:30-36): the complete
 * chart adds the depreciation wiring of account 204.
 */
export const ES_FULL_ACCOUNT_DEFAULTS: Readonly<Record<string, EsTemplateFieldValues>> = {
  account_full_204: {
    assetDepreciationAccountId: {
      kind: 'ref',
      model: 'account.account',
      xmlid: 'account_common_2800',
    },
    assetExpenseAccountId: { kind: 'ref', model: 'account.account', xmlid: 'account_common_682' },
  },
};

/**
 * The account defaults of a chart, resolved through its parent chain (child
 * wins per account xmlid), mirroring the template loader's merge.
 */
export function esChartAccountDefaults(
  chartCode: string,
): Readonly<Record<string, EsTemplateFieldValues>> {
  const merged: Record<string, EsTemplateFieldValues> = {};
  for (const code of esChartParentChain(chartCode)) {
    if (code === 'es_common') Object.assign(merged, ES_COMMON_ACCOUNT_DEFAULTS);
    if (code === 'es_full') Object.assign(merged, ES_FULL_ACCOUNT_DEFAULTS);
  }
  return merged;
}
