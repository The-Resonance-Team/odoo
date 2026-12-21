import type { BdTranslatedText } from './bundle';

/**
 * One repartition line of the demo tax, mirroring the Command.create dicts of
 * demo/account_demo.py:26-43. Odoo creates the base line without an account
 * and the tax line with the VDS payable account.
 */
export interface BdDemoRepartitionLine {
  readonly repartitionType: 'base' | 'tax';
  readonly accountXmlid: string | null;
}

/**
 * The demo withholding tax of demo/account_demo.py:17-45. Only the values the
 * template sets are recorded: amount_type, type_tax_use and is_withholding_tax
 * keep their account.tax ORM defaults (percent, sale, false), exactly like
 * Odoo, which never sets them here.
 */
export interface BdDemoTax {
  readonly xmlid: string;
  readonly name: BdTranslatedText;
  /** Odoo Float -15 as exact decimal text. */
  readonly amount: string;
  readonly taxGroupXmlid: string;
  readonly description: BdTranslatedText;
  readonly invoiceLabel: BdTranslatedText;
  readonly invoiceRepartitionLines: readonly BdDemoRepartitionLine[];
  readonly refundRepartitionLines: readonly BdDemoRepartitionLine[];
}

const repartitionLines = (): readonly BdDemoRepartitionLine[] => [
  { repartitionType: 'base', accountXmlid: null },
  { repartitionType: 'tax', accountXmlid: 'l10n_bd_211530' },
];

/**
 * `_l10n_bd_withholding_tax_account_tax_demo` (demo/account_demo.py:17-45),
 * keyed like Odoo's template data by the bare xmlid. The tax uses the local
 * VDS tax group and the VDS payable account on both tax repartition lines.
 */
export function bdWithholdingTaxDemoTax(): Readonly<Record<string, BdDemoTax>> {
  return {
    withholding_demo_tax: {
      xmlid: 'withholding_demo_tax',
      name: { en_US: 'VDS 15%' },
      amount: '-15',
      taxGroupXmlid: 'tax_group_bd_vds',
      description: { en_US: 'VAT Deducted at Source' },
      invoiceLabel: { en_US: 'VDS 15%' },
      invoiceRepartitionLines: repartitionLines(),
      refundRepartitionLines: repartitionLines(),
    },
  };
}

/**
 * `_withholding_tax_account_tax_group_demo` (demo/account_demo.py:10-15): for
 * template 'bd' the generic `withholding_demo_tax_group` entry is removed
 * because the demo tax above uses the local VDS group. Only that one key is
 * removed; the mapping is returned as a copy, the input is never mutated.
 */
export function bdWithholdingTaxGroupDemo<T>(
  groups: Readonly<Record<string, T>>,
  templateCode: string,
): Readonly<Record<string, T>> {
  if (templateCode !== 'bd') return { ...groups };
  const { withholding_demo_tax_group: _removed, ...rest } = groups;
  return rest;
}
