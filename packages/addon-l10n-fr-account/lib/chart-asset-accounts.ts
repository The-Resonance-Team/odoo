import type { FrTemplateFields, FrTemplateValue } from './chart-template';

/**
 * `_get_fr_comp_account_account`
 * (odoo-old/addons/l10n_fr_account/models/template_fr_comp.py:46-149): for each
 * fixed-asset account of the companies plan, the depreciation account and the
 * expense account it posts to. Keys and values are the Odoo account xmlids
 * verbatim.
 */

const ref = (xmlid: string): FrTemplateValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});

const assetPair = (depreciationXmlid: string, expenseXmlid: string): FrTemplateFields => ({
  asset_depreciation_account_id: ref(depreciationXmlid),
  asset_expense_account_id: ref(expenseXmlid),
});

/** The 25 asset accounts of the fr_comp template. */
export const FR_COMP_ACCOUNT_DEFAULTS: Readonly<Record<string, FrTemplateFields>> = {
  pcg_2011: assetPair('pcg_2801', 'pcg_68111'),
  pcg_203: assetPair('pcg_2801', 'pcg_68111'),
  pcg_205: assetPair('pcg_2805', 'pcg_68111'),
  pcg_206: assetPair('pcg_2806', 'pcg_68111'),
  pcg_207: assetPair('pcg_2807', 'pcg_68111'),
  pcg_208: assetPair('pcg_2808', 'pcg_68111'),
  pcg_2113: assetPair('pcg_2813', 'pcg_68112'),
  pcg_212: assetPair('pcg_2812', 'pcg_68112'),
  pcg_2131: assetPair('pcg_2813', 'pcg_68112'),
  pcg_2135: assetPair('pcg_2813', 'pcg_68112'),
  pcg_2138_account: assetPair('pcg_2813', 'pcg_68112'),
  pcg_214: assetPair('pcg_2814', 'pcg_68112'),
  pcg_21511: assetPair('pcg_2815', 'pcg_68112'),
  pcg_21514: assetPair('pcg_2815', 'pcg_68112'),
  pcg_21531: assetPair('pcg_2815', 'pcg_68112'),
  pcg_21534: assetPair('pcg_2815', 'pcg_68112'),
  pcg_2154: assetPair('pcg_2815', 'pcg_68112'),
  pcg_2155: assetPair('pcg_2815', 'pcg_68112'),
  pcg_2157: assetPair('pcg_2815', 'pcg_68112'),
  pcg_2181: assetPair('pcg_2818', 'pcg_68112'),
  pcg_2182: assetPair('pcg_2818', 'pcg_68112'),
  pcg_2183: assetPair('pcg_2818', 'pcg_68112'),
  pcg_2184: assetPair('pcg_2818', 'pcg_68112'),
  pcg_2185: assetPair('pcg_2818', 'pcg_68112'),
  pcg_2186: assetPair('pcg_2818', 'pcg_68112'),
};
