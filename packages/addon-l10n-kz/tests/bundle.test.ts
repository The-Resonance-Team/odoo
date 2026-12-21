import { describe, expect, test } from 'bun:test';

import {
  KZ_ACCOUNTS,
  KZ_FISCAL_POSITIONS,
  KZ_TAG_NAMES,
  KZ_TAXES,
  KZ_TAX_GROUPS,
} from '@odoo/addon-l10n-kz';

const repartition = KZ_TAXES.flatMap((tax) => tax.repartitionLines);

describe('KZ chart bundle (pinned l10n_kz Odoo 20)', () => {
  test('pins the source counts', () => {
    expect(KZ_ACCOUNTS).toHaveLength(280);
    expect(KZ_TAX_GROUPS).toHaveLength(4);
    expect(KZ_FISCAL_POSITIONS).toHaveLength(3);
    expect(KZ_TAXES).toHaveLength(24);
    expect(repartition).toHaveLength(96);
    expect(KZ_TAG_NAMES).toHaveLength(15);
  });

  test('every tax is a percent tax with base/tax lines for invoice and refund', () => {
    for (const tax of KZ_TAXES) {
      expect(tax.amountType).toBe('percent');
      expect(
        tax.repartitionLines.map((line) => `${line.repartitionType}/${line.documentType}`),
      ).toEqual(['base/invoice', 'tax/invoice', 'base/refund', 'tax/refund']);
    }
  });

  test('tag names are exactly the distinct repartition tags', () => {
    const distinct = [...new Set(repartition.flatMap((line) => line.tagNames))];
    expect(distinct).toEqual([...KZ_TAG_NAMES]);
  });

  test('every tax carries exactly one fiscal position and all three are used', () => {
    for (const tax of KZ_TAXES) expect(tax.fiscalPositionXmlids).toHaveLength(1);
    expect([...new Set(KZ_TAXES.flatMap((tax) => tax.fiscalPositionXmlids))].sort()).toEqual(
      KZ_FISCAL_POSITIONS.map((position) => position.xmlid).sort(),
    );
  });

  test('only the four import taxes keep a domestic original tax', () => {
    expect(
      KZ_TAXES.filter((tax) => tax.originalTaxXmlids.length > 0).map((tax) => [
        tax.xmlid,
        ...tax.originalTaxXmlids,
      ]),
    ).toEqual([
      ['l10n_kz_tax_vat_12_purchase_import', 'l10n_kz_tax_vat_12_purchase'],
      ['l10n_kz_tax_vat_20_purchase_import', 'l10n_kz_tax_vat_20_purchase'],
      ['l10n_kz_tax_vat_12_purchase_eeu', 'l10n_kz_tax_vat_12_purchase'],
      ['l10n_kz_tax_vat_20_purchase_eeu', 'l10n_kz_tax_vat_20_purchase'],
    ]);
  });

  test('account codes are unique, four digits and fully padded', () => {
    expect(new Set(KZ_ACCOUNTS.map((account) => account.code)).size).toBe(280);
    expect(KZ_ACCOUNTS.every((account) => /^\d{4}$/.test(account.code))).toBe(true);
  });

  test('tax groups declare KZ and the VAT rates', () => {
    expect(KZ_TAX_GROUPS.map((group) => [group.xmlid, group.countryCode])).toEqual([
      ['tax_group_vat_exempt', 'KZ'],
      ['tax_group_vat_0', 'KZ'],
      ['tax_group_vat_12', 'KZ'],
      ['tax_group_vat_20', 'KZ'],
    ]);
    expect(KZ_TAX_GROUPS.map((group) => group.name.en_US)).toEqual([
      'VAT Exempt',
      'VAT 0%',
      'VAT 12%',
      'VAT 20%',
    ]);
    expect(KZ_TAX_GROUPS[0]?.name.ru).toBe('НДС не облагается');
  });

  test('only the two VAT accounts are posted to by taxes', () => {
    const accounts = new Set(
      repartition.flatMap((line) => (line.accountXmlid ? [line.accountXmlid] : [])),
    );
    expect([...accounts].sort()).toEqual(['kz1420', 'kz3130']);
  });

  test('fiscal positions keep their sequence, auto-apply and country refs', () => {
    expect(
      KZ_FISCAL_POSITIONS.map((position) => [
        position.sequence,
        position.autoApply,
        position.countryCode,
        position.countryGroupXmlid,
      ]),
    ).toEqual([
      [1, true, 'KZ', null],
      [2, true, null, 'base.eurasian_economic_union'],
      [3, true, null, null],
    ]);
  });
});
