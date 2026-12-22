import { describe, expect, test } from 'bun:test';

import { isOssDomesticTax, isOssTaxGroupXmlId } from '../index';

// Odoo source: odoo-old/addons/l10n_eu_oss/models/res_company.py:28-41.
describe('isOssDomesticTax', () => {
  const tax = { typeTaxUse: 'sale', amountType: 'percent', taxGroupId: 5 };

  test('accepts a sale percent tax outside the OSS groups', () => {
    expect(isOssDomesticTax(tax, [])).toBe(true);
    expect(isOssDomesticTax(tax, [6, 7])).toBe(true);
  });

  test('rejects a tax already in an OSS group', () => {
    expect(isOssDomesticTax(tax, [5])).toBe(false);
  });

  test('rejects other tax uses and amount types', () => {
    expect(isOssDomesticTax({ ...tax, typeTaxUse: 'purchase' }, [])).toBe(false);
    expect(isOssDomesticTax({ ...tax, amountType: 'fixed' }, [])).toBe(false);
  });

  test('a tax without a group is not in the OSS groups', () => {
    expect(isOssDomesticTax({ ...tax, taxGroupId: null }, [])).toBe(true);
    expect(isOssDomesticTax({ ...tax, taxGroupId: undefined }, [5])).toBe(true);
  });
});

describe('isOssTaxGroupXmlId', () => {
  test('matches the account.tax.group rows named oss_tax_group', () => {
    expect(isOssTaxGroupXmlId('account', 'account.tax.group', '1_oss_tax_group_20_0_BE')).toBe(
      true,
    );
    expect(isOssTaxGroupXmlId('account', 'account.tax.group', 'OSS_TAX_GROUP')).toBe(true);
  });

  test('rejects other modules, models or names', () => {
    expect(isOssTaxGroupXmlId('l10n_eu_oss', 'account.tax.group', 'oss_tax_group')).toBe(false);
    expect(isOssTaxGroupXmlId('account', 'account.tax', 'oss_tax_group')).toBe(false);
    expect(isOssTaxGroupXmlId('account', 'account.tax.group', 'other_group')).toBe(false);
  });
});
