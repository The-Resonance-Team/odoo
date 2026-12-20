/**
 * `account.account` defaults of the `fr_comp` chart template
 * (addons/l10n_fr_account/models/template_fr_comp.py:46-148).
 *
 * Every entry pairs a fixed-asset account with its depreciation account and
 * its expense account. The map keeps Odoo's field names.
 */
import type { FrTemplateDefaultValue, FrTemplateFieldValues } from './template-types';

const account = (xmlid: string): FrTemplateDefaultValue => ({
  kind: 'ref',
  model: 'account.account',
  xmlid,
});

const assetPair = (
  depreciationAccountXmlid: string,
  expenseAccountXmlid = 'pcg_68112',
): FrTemplateFieldValues => ({
  assetDepreciationAccountId: account(depreciationAccountXmlid),
  assetExpenseAccountId: account(expenseAccountXmlid),
});

/** `_get_fr_comp_account_account` (template_fr_comp.py:46-148), 25 entries. */
export const FR_COMP_ACCOUNT_DEFAULTS: Readonly<Record<string, FrTemplateFieldValues>> = {
  pcg_2011: assetPair('pcg_2801', 'pcg_68111'),
  pcg_203: assetPair('pcg_2801', 'pcg_68111'),
  pcg_205: assetPair('pcg_2805', 'pcg_68111'),
  pcg_206: assetPair('pcg_2806', 'pcg_68111'),
  pcg_207: assetPair('pcg_2807', 'pcg_68111'),
  pcg_208: assetPair('pcg_2808', 'pcg_68111'),
  pcg_2113: assetPair('pcg_2813'),
  pcg_212: assetPair('pcg_2812'),
  pcg_2131: assetPair('pcg_2813'),
  pcg_2135: assetPair('pcg_2813'),
  pcg_2138_account: assetPair('pcg_2813'),
  pcg_214: assetPair('pcg_2814'),
  pcg_21511: assetPair('pcg_2815'),
  pcg_21514: assetPair('pcg_2815'),
  pcg_21531: assetPair('pcg_2815'),
  pcg_21534: assetPair('pcg_2815'),
  pcg_2154: assetPair('pcg_2815'),
  pcg_2155: assetPair('pcg_2815'),
  pcg_2157: assetPair('pcg_2815'),
  pcg_2181: assetPair('pcg_2818'),
  pcg_2182: assetPair('pcg_2818'),
  pcg_2183: assetPair('pcg_2818'),
  pcg_2184: assetPair('pcg_2818'),
  pcg_2185: assetPair('pcg_2818'),
  pcg_2186: assetPair('pcg_2818'),
};
