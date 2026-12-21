/**
 * ETA tax codes of account.tax.l10n_eg_eta_code
 * (models/account_tax.py:8-67, 56 selection values).
 *
 * The field is a plain Selection: Odoo stores the code and displays the
 * label, and an empty value is allowed (default False). This module keeps the
 * declaration order and the exact labels; translation of the labels is not
 * ported.
 */
export interface EgEtaCode {
  readonly code: string;
  readonly label: string;
}

export const EG_ETA_CODES = [
  { code: 't1_v001', label: 'T1 - V001 - Export' },
  { code: 't1_v002', label: 'T1 - V002 - Export to free areas and other areas' },
  { code: 't1_v003', label: 'T1 - V003 - Exempted good or service' },
  { code: 't1_v004', label: 'T1 - V004 - A non-taxable good or service' },
  { code: 't1_v005', label: 'T1 - V005 - Exemptions for diplomats, consulates and embassies' },
  { code: 't1_v006', label: 'T1 - V006 - Defence and National security Exemptions' },
  { code: 't1_v007', label: 'T1 - V007 - Agreements exemptions' },
  { code: 't1_v008', label: 'T1 - V008 - Special Exemption and other reasons' },
  { code: 't1_v009', label: 'T1 - V009 - General Item sales' },
  { code: 't1_v010', label: 'T1 - V010 - Other Rates' },
  { code: 't2_tbl01', label: 'T2 - Tbl01 - Table tax (percentage)' },
  { code: 't3_tbl02', label: 'T3 - Tbl02 - Table tax (Fixed Amount)' },
  { code: 't4_w001', label: 'T4 - W001 - Contracting' },
  { code: 't4_w002', label: 'T4 - W002 - Supplies' },
  { code: 't4_w003', label: 'T4 - W003 - Purchases' },
  { code: 't4_w004', label: 'T4 - W004 - Services' },
  {
    code: 't4_w005',
    label:
      'T4 - W005 - Sums paid by the cooperative societies for car transportation to their members',
  },
  { code: 't4_w006', label: 'T4 - W006 - Commission agency & brokerage' },
  {
    code: 't4_w007',
    label:
      'T4 - W007 - Discounts & grants & additional exceptional incentives (smoke, cement companies)',
  },
  {
    code: 't4_w008',
    label:
      'T4 - W008 - All discounts & grants & commissions (petroleum, telecommunications, and other)',
  },
  { code: 't4_w009', label: 'T4 - W009 - Supporting export subsidies' },
  { code: 't4_w010', label: 'T4 - W010 - Professional fees' },
  { code: 't4_w011', label: 'T4 - W011 - Commission & brokerage _A_57' },
  { code: 't4_w012', label: 'T4 - W012 - Hospitals collecting from doctors' },
  { code: 't4_w013', label: 'T4 - W013 - Royalties' },
  { code: 't4_w014', label: 'T4 - W014 - Customs clearance' },
  { code: 't4_w015', label: 'T4 - W015 - Exemption' },
  { code: 't4_w016', label: 'T4 - W016 - advance payments' },
  { code: 't5_st01', label: 'T5 - ST01 - Stamping tax (percentage)' },
  { code: 't6_st02', label: 'T6 - ST02 - Stamping Tax (amount)' },
  { code: 't7_ent01', label: 'T7 - Ent01 - Entertainment tax (rate)' },
  { code: 't7_ent02', label: 'T7 - Ent02 - Entertainment tax (amount)' },
  { code: 't8_rd01', label: 'T8 - RD01 - Resource development fee (rate)' },
  { code: 't8_rd02', label: 'T8 - RD02 - Resource development fee (amount)' },
  { code: 't9_sc01', label: 'T9 - SC01 - Service charges (rate)' },
  { code: 't9_sc02', label: 'T9 - SC02 - Service charges (amount)' },
  { code: 't10_mn01', label: 'T10 - Mn01 - Municipality Fees (rate)' },
  { code: 't10_mn02', label: 'T10 - Mn02 - Municipality Fees (amount)' },
  { code: 't11_mi01', label: 'T11 - MI01 - Medical insurance fee (rate)' },
  { code: 't11_mi02', label: 'T11 - MI02 - Medical insurance fee (amount)' },
  { code: 't12_of01', label: 'T12 - OF01 - Other fees (rate)' },
  { code: 't12_of02', label: 'T12 - OF02 - Other fees (amount)' },
  { code: 't13_st03', label: 'T13 - ST03 - Stamping tax (percentage)' },
  { code: 't14_st04', label: 'T14 - ST04 - Stamping Tax (amount)' },
  { code: 't15_ent03', label: 'T15 - Ent03 - Entertainment tax (rate)' },
  { code: 't15_ent04', label: 'T15 - Ent04 - Entertainment tax (amount)' },
  { code: 't16_rd03', label: 'T16 - RD03 - Resource development fee (rate)' },
  { code: 't16_rd04', label: 'T16 - RD04 - Resource development fee (amount)' },
  { code: 't17_sc03', label: 'T17 - SC03 - Service charges (rate)' },
  { code: 't17_sc04', label: 'T17 - SC04 - Service charges (amount)' },
  { code: 't18_mn03', label: 'T18 - Mn03 - Municipality Fees (rate)' },
  { code: 't18_mn04', label: 'T18 - Mn04 - Municipality Fees (amount)' },
  { code: 't19_mi03', label: 'T19 - MI03 - Medical insurance fee (rate)' },
  { code: 't19_mi04', label: 'T19 - MI04 - Medical insurance fee (amount)' },
  { code: 't20_of03', label: 'T20 - OF03 - Other fees (rate)' },
  { code: 't20_of04', label: 'T20 - OF04 - Other fees (amount)' },
] as const satisfies readonly EgEtaCode[];

export type EgEtaCodeName = (typeof EG_ETA_CODES)[number]['code'];

const LABEL_BY_CODE: ReadonlyMap<string, string> = new Map(
  EG_ETA_CODES.map((entry) => [entry.code, entry.label]),
);

/**
 * Selection label of a code (account_tax.py:8-67), or null for an
 * empty/unknown value; Odoo's empty default False has no label.
 */
export function egEtaCodeLabel(code: string | null | undefined): string | null {
  if (!code) return null;
  return LABEL_BY_CODE.get(code) ?? null;
}

/** Whether the code belongs to the account_tax.py:8-67 selection. */
export function isEgEtaCode(code: string): code is EgEtaCodeName {
  return LABEL_BY_CODE.has(code);
}
