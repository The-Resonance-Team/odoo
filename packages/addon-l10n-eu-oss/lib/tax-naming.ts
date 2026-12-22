/**
 * EU OSS tax naming and creation plan, ported from Odoo 20 `l10n_eu_oss`.
 *
 * Odoo builds names from Python floats and xml ids; `formatTaxRate` covers
 * the float formatting.
 */

import { formatTaxRate } from './rate';
import { euOssTaxRate } from './tax-map';

/**
 * Local xml id of the OSS tax group for one rate:
 * `f"{company.id}_oss_tax_group_{str(tax_amount).replace('.', '_')}_{fiscal_country_code}"`.
 * Source: `res_company.py:110`.
 */
export function ossTaxGroupXmlId(
  companyId: number,
  taxRate: number,
  fiscalCountryCode: string,
): string {
  return `${companyId}_oss_tax_group_${formatTaxRate(taxRate).replace('.', '_')}_${fiscalCountryCode}`;
}

/** Tax group name. Source: `res_company.py:117`. */
export function ossTaxGroupName(taxRate: number): string {
  return `OSS ${formatTaxRate(taxRate)}%`;
}

/** Tax description. Source: `res_company.py:139`. */
export function ossTaxDescription(taxRate: number): string {
  return `${formatTaxRate(taxRate)}%`;
}

/**
 * Name of the foreign OSS tax:
 * `<rate>% <destination code> <destination vat label>`.
 * An empty label keeps the trailing space, as the f-string does.
 * Source: `res_company.py:123`.
 */
export function foreignTaxName(
  taxRate: number,
  destinationCountryCode: string,
  destinationVatLabel: string,
): string {
  return `${formatTaxRate(taxRate)}% ${destinationCountryCode} ${destinationVatLabel}`;
}

/**
 * Name of a recreated foreign tax when one with the same name exists: Odoo's
 * `_('%(tax_name)s (Copy)', tax_name=...)`. The translation is not ported; the
 * English template is returned.
 * Source: `res_company.py:130`.
 */
export function foreignTaxCopyName(existingTaxName: string): string {
  return `${existingTaxName} (Copy)`;
}

export interface OssTaxPlanInput {
  readonly domesticTaxId: number;
  readonly domesticCountryCode: string;
  readonly domesticTaxRate: number;
  readonly destinationCountryCode: string;
  readonly destinationVatLabel: string;
  readonly fiscalPositionOriginalTaxIds: readonly number[];
  /** `tax.amount` of the destination position's percent taxes. */
  readonly fiscalPositionTaxRates: Iterable<number>;
  readonly companyId: number;
  readonly companyFiscalCountryCode: string;
  readonly existingForeignTaxName?: string | null;
}

export interface OssTaxPlan {
  readonly amount: number;
  readonly taxGroupXmlId: string;
  readonly taxGroupName: string;
  readonly name: string;
  readonly description: string;
  readonly typeTaxUse: 'sale';
  readonly sequence: 1000;
  readonly originalTaxId: number;
}

/**
 * The foreign OSS tax Odoo creates for one domestic tax and destination, or
 * null when it creates none. Odoo skips when the mapped rate is falsy (a 0%
 * mapping is "no tax"), when the domestic tax is already an original tax of
 * the position, or when the position already has a percent tax at that rate.
 * Source: `res_company.py:104-146`.
 */
export function ossTaxPlan(input: OssTaxPlanInput): OssTaxPlan | null {
  const amount = euOssTaxRate(
    input.domesticCountryCode,
    input.domesticTaxRate,
    input.destinationCountryCode,
  );
  if (!amount) return null;
  if (input.fiscalPositionOriginalTaxIds.includes(input.domesticTaxId)) return null;
  if (new Set(input.fiscalPositionTaxRates).has(amount)) return null;
  return {
    amount,
    taxGroupXmlId: ossTaxGroupXmlId(input.companyId, amount, input.companyFiscalCountryCode),
    taxGroupName: ossTaxGroupName(amount),
    name: input.existingForeignTaxName
      ? foreignTaxCopyName(input.existingForeignTaxName)
      : foreignTaxName(amount, input.destinationCountryCode, input.destinationVatLabel),
    description: ossTaxDescription(amount),
    typeTaxUse: 'sale',
    sequence: 1000,
    originalTaxId: input.domesticTaxId,
  };
}
