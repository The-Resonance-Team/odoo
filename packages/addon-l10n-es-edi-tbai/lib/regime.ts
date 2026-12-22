// Spanish VAT regime codes as TicketBAI uses them.
// Sources: odoo-old/addons/l10n_es_edi_tbai/const.py:4,
// l10n_es_edi_tbai/models/account_tax.py:8-34,
// l10n_es_edi_tbai/models/res_company.py:96-111,
// l10n_es_edi_tbai/models/l10n_es_edi_tbai_document.py:453-472,
// l10n_es_edi_tbai/models/account_move.py:296-306,
// odoo-old/addons/l10n_es/models/account_tax.py:139-141,
// odoo-old/addons/l10n_es/models/res_company.py:32-52.

import { TBAI_EXTRA_CODES_SALE } from './const';

/** `_l10n_es_regime_code_aeat` (l10n_es account_tax.py:139-141): drop the internal suffix. */
export function regimeCodeAeat(code: string | null | undefined): string | false {
  return code ? code.split('_')[0]! : false;
}

/** The invoice regime code: the AEAT code, or `01` (account_move.py:296). */
export function invoiceRegimeCode(code: string | null | undefined): string {
  return (regimeCodeAeat(code) || '01') as string;
}

/** `_get_regime_code_value` (l10n_es_edi_tbai_document.py:471-472). */
export function regimeCodeValue(regimeCode: string): { regimeKey: string[] } {
  return { regimeKey: [regimeCode] };
}

/**
 * `_l10n_es_special_vat_regime_codes` with the TicketBAI override
 * (l10n_es res_company.py:32-39, tbai res_company.py:96-102): an enabled
 * TicketBAI company maps equivalence surcharge to `51` and simplified to `52`.
 */
export function specialVatRegimeCodes(input: {
  isTbaiEnabled: boolean;
  baseCodes: Readonly<Record<string, string>>;
}): Record<string, string> {
  const codes: Record<string, string> = { ...input.baseCodes };
  if (input.isTbaiEnabled) {
    codes.equivalence_surcharge = '51';
    codes.simplified = '52';
  }
  return codes;
}

/**
 * `_l10n_es_regime_available_codes` with the TicketBAI override
 * (l10n_es res_company.py:41-52, tbai res_company.py:104-111): on the sale side
 * an enabled TicketBAI company also offers the five TicketBAI-only codes.
 */
export function regimeAvailableCodes(input: {
  use: string;
  isTbaiEnabled: boolean;
  baseCodes: readonly string[];
}): readonly string[] {
  if (input.use === 'sale' && input.isTbaiEnabled) {
    return [...input.baseCodes, ...TBAI_EXTRA_CODES_SALE];
  }
  return input.baseCodes;
}

/** The five labels TicketBAI adds to the shared regime-code catalog (account_tax.py:19-33). */
export const TBAI_REGIME_CODE_LABELS: Readonly<Record<string, string>> = {
  '19': '19 - Activities under the Special Regime for Agriculture, Livestock and Fisheries (REAGYP)',
  '51': '51 - Equivalence surcharge',
  '52': '52 - Simplified regime',
  '53': '53 - Operations by persons/entities not considered businesses or professionals for VAT purposes',
  '54': '54 - Operations from a permanent establishment for indirect tax purposes in Canarias, Ceuta or Melilla',
};

/** `_l10n_es_regime_code_labels` (tbai account_tax.py:11-33): the shared labels plus the five above. */
export function tbaiRegimeCodeLabels(
  baseLabels: Readonly<Record<string, string>>,
): Record<string, string> {
  return { ...baseLabels, ...TBAI_REGIME_CODE_LABELS };
}

/**
 * The Canarias/Ceuta/Melilla and `no_sujeto_loc` override of `_get_sale_values`
 * (l10n_es_edi_tbai_document.py:459-463): a Spanish partner in TF, GC, CE or ME
 * with a localization tax forces regime key `08`.
 */
export function regimeKeyOverride(input: {
  partnerCountryCode: string | null;
  partnerStateCode: string | null;
  taxL10nEsTypes: readonly (string | null)[];
}): ['08'] | null {
  const stateCode = input.partnerStateCode;
  const isCanaryOrAfrica = stateCode !== null && ['TF', 'GC', 'CE', 'ME'].includes(stateCode);
  if (
    input.partnerCountryCode === 'ES' &&
    isCanaryOrAfrica &&
    input.taxL10nEsTypes.includes('no_sujeto_loc')
  ) {
    return ['08'];
  }
  return null;
}

/** `nosujeto_causa` (account_move.py:296-306): OSS/Canarias operations (regime 17/54) use `IE`, else `RL`. */
export function nosujetoCausa(regimeCode: string): 'IE' | 'RL' {
  return regimeCode === '17' || regimeCode === '54' ? 'IE' : 'RL';
}
