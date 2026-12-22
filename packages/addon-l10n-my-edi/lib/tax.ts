// Pure tax decisions for the MyInvois export.
// Sources:
//   odoo-old/addons/l10n_my_edi/models/account_tax.py
//   odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py
// Tax computation itself belongs to pkg-tax; only the MyInvois-specific
// mapping and grouping keys are ported here.

import type { MalaysianTaxType } from './types';

/**
 * `_compute_l10n_my_tax_type` (account_tax.py:37-50): outside Malaysia the
 * type is unset; an exempt zero-amount tax with a scope is 'E'; otherwise the
 * scope picks sales tax, service tax or not applicable.
 */
export function computeMalaysianTaxType(input: {
  readonly amount: number;
  readonly countryCode?: string | null;
  readonly taxScope?: string | null;
}): MalaysianTaxType | null {
  if (input.countryCode !== 'MY') {
    return null;
  }
  if (input.amount === 0 && input.taxScope) {
    return 'E';
  }
  if (input.taxScope === 'consu') {
    return '01';
  }
  if (input.taxScope === 'service') {
    return '02';
  }
  return '06';
}

export interface TaxSnapshot {
  readonly taxType?: MalaysianTaxType | null;
  readonly amount: number;
  readonly amountType: string;
  readonly exemptionReason?: string | null;
}

export interface TaxGroupingKey {
  readonly taxCategoryCode: MalaysianTaxType | null;
  readonly taxExemptionReason?: string;
  readonly amount: number;
  readonly amountType: string;
}

/**
 * `tax_grouping_function` (account_edi_xml_ubl_my.py:161-190): groups base
 * lines by tax category. A line without a tax returns null for a regular
 * invoice (the caller raises a UserError); consolidated documents fall back to
 * category '06' with a zero amount. Only an exempt tax carries a reason, and
 * the document's reason wins over the tax's own.
 */
export function taxGroupingKey(input: {
  readonly tax?: TaxSnapshot | null;
  readonly isConsolidated: boolean;
  readonly documentExemptionReason?: string | null;
}): TaxGroupingKey | null {
  const { tax } = input;
  if (!tax && !input.isConsolidated) {
    return null;
  }
  const isExemptTax = tax?.taxType === 'E';
  const exemptionReason = isExemptTax
    ? input.documentExemptionReason || tax.exemptionReason || undefined
    : undefined;
  return {
    taxCategoryCode: tax ? (tax.taxType ?? null) : '06',
    taxExemptionReason: exemptionReason,
    amount: tax ? tax.amount : 0.0,
    amountType: tax ? tax.amountType : 'percent',
  };
}

/**
 * `_compute_l10n_my_edi_display_tax_exemption_reason`
 * (account_move.py:102-108): the field is only shown when a proxy user is
 * registered and one of the invoice taxes is an exempt tax.
 */
export function displayTaxExemptionReason(input: {
  readonly hasProxyUser: boolean;
  readonly taxTypes: readonly (MalaysianTaxType | null | undefined)[];
}): boolean {
  return input.hasProxyUser && input.taxTypes.some((taxType) => taxType === 'E');
}

export interface TaxCategoryValues {
  readonly id: string;
  readonly name?: string;
  readonly percent?: number;
  readonly taxExemptionReason?: string;
  readonly taxScheme: {
    readonly id: string;
    readonly schemeId: string;
    readonly schemeAgencyId: string;
  };
}

/**
 * `_get_tax_category_node` (account_edi_xml_ubl_my.py:335-349): the category
 * node values. `cbc:Percent` is only emitted for a percent tax, and the
 * exemption reason doubles as the category name.
 */
export function taxCategoryValues(key: TaxGroupingKey): TaxCategoryValues {
  return {
    id: key.taxCategoryCode ?? '',
    name: key.taxExemptionReason,
    percent: key.amountType === 'percent' ? key.amount : undefined,
    taxExemptionReason: key.taxExemptionReason,
    taxScheme: { id: 'OTH', schemeId: 'UN/ECE 5153', schemeAgencyId: '6' },
  };
}
