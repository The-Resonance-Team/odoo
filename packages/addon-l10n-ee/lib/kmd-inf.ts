import { EE_TAXES, type EeTaxBundleRow } from './bundle';

/**
 * KMD INF codes of l10n_ee/models/account_tax.py:7-17. The field is
 * `l10n_ee_kmd_inf_code`, a selection with default False, used for the
 * comments/special code column of the KMD INF report; the rewrite stores it on
 * the AccountTaxL10nEe sidecar (l10nEeKmdInfCode). Labels are the verbatim
 * Odoo selection labels.
 */
export const KMD_INF_CODES = [
  { code: '1', label: 'Sale KMS §41/42' },
  { code: '2', label: 'Sale KMS §41^1' },
  { code: '11', label: 'Purchase KMS §29(4)/30/32' },
  { code: '12', label: 'Purchase KMS §41^1' },
] as const;

export type KmdInfCode = (typeof KMD_INF_CODES)[number]['code'];

export function isKmdInfCode(value: string): value is KmdInfCode {
  return KMD_INF_CODES.some((option) => option.code === value);
}

export function kmdInfCodeLabel(code: KmdInfCode): string {
  const option = KMD_INF_CODES.find((candidate) => candidate.code === code);
  if (!option) return '';
  return option.label;
}

/** Taxes carrying a KMD INF code, optionally only those with the given code. */
export function eeKmdInfTaxes(code?: KmdInfCode): readonly EeTaxBundleRow[] {
  return EE_TAXES.filter(
    (tax) => tax.kmdInfCode !== null && (code === undefined || tax.kmdInfCode === code),
  );
}
