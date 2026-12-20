import { describe, expect, test } from 'bun:test';

import {
  BE_NO_SUBJECT_TO_VAT_FISCAL_POSITION_XMLID,
  BE_VAT_DISABLED_DEFAULT_TAX_XMLID,
  BE_VAT_DISABLED_PURCHASE_TAX_XMLIDS,
  beDefaultVatDisabledTaxXmlid,
  beVatDisabledApplies,
  beVatDisabledPlan,
  beVatDisabledTaxReplacements,
  type BeTaxAmountRow,
  type BeVatDisabledChartData,
  type BeVatDisabledCompany,
} from '@odoo/addon-l10n-be';

// odoo-old/addons/l10n_be/models/res_company.py:21-67 (Odoo 20 @
// 67611077d3ee). The ORM recordset operations are replaced by plain inputs;
// the plan is what Odoo would write.
const company = (overrides: Partial<BeVatDisabledCompany> = {}): BeVatDisabledCompany => ({
  vatDisabledAvailable: true,
  fiscalCountryCode: 'BE',
  chartTemplate: 'be_comp',
  vatDisabled: true,
  ...overrides,
});

const chart: BeVatDisabledChartData = {
  defaultPurchaseTaxXmlid: 'attn_VAT-IN-V81-21',
  defaultPurchaseReceiptFiscalPositionXmlid: 'fiscal_position_template_6',
};

const taxes: readonly BeTaxAmountRow[] = [
  { id: 1n, amount: 21 },
  { id: 2n, amount: 21, xmlid: 'attn_VAT-IN-21-ND' },
  { id: 3n, amount: 12 },
  { id: 4n, amount: 6 },
  { id: 5n, amount: 0 },
  { id: 6n, amount: 21 },
];

describe('beDefaultVatDisabledTaxXmlid (res_company.py:21-25)', () => {
  test('Belgium gets the 0% non-deductible sale tax', () => {
    expect(beDefaultVatDisabledTaxXmlid('BE')).toBe(BE_VAT_DISABLED_DEFAULT_TAX_XMLID);
    expect(BE_VAT_DISABLED_DEFAULT_TAX_XMLID).toBe('attn_VAT-OUT-00-NA-S');
  });

  test('another fiscal country defers to the base method', () => {
    expect(beDefaultVatDisabledTaxXmlid('FR')).toBeNull();
    expect(beDefaultVatDisabledTaxXmlid(null)).toBeNull();
  });
});

describe('beVatDisabledApplies (res_company.py:29 filter)', () => {
  test('requires the flag, the BE fiscal country and a chart template', () => {
    expect(beVatDisabledApplies(company())).toBe(true);
    expect(beVatDisabledApplies(company({ vatDisabledAvailable: false }))).toBe(false);
    expect(beVatDisabledApplies(company({ fiscalCountryCode: 'NL' }))).toBe(false);
    expect(beVatDisabledApplies(company({ chartTemplate: null }))).toBe(false);
  });
});

describe('beVatDisabledTaxReplacements (res_company.py:50-60)', () => {
  test('groups purchase taxes by amount without the ND taxes', () => {
    expect(beVatDisabledTaxReplacements(taxes)).toEqual([
      { amount: 21, taxXmlid: 'attn_VAT-IN-21-ND', originalTaxIds: [1n, 6n] },
      { amount: 12, taxXmlid: 'attn_VAT-IN-12-ND', originalTaxIds: [3n] },
      { amount: 6, taxXmlid: 'attn_VAT-IN-06-ND', originalTaxIds: [4n] },
      { amount: 0, taxXmlid: 'attn_VAT-IN-00-ND', originalTaxIds: [5n] },
    ]);
    expect(BE_VAT_DISABLED_PURCHASE_TAX_XMLIDS[21]).toBe('attn_VAT-IN-21-ND');
  });

  test('an amount without a matching tax gets an empty group', () => {
    const onlyZero = beVatDisabledTaxReplacements([{ id: 9n, amount: 0 }]);
    expect(onlyZero.map((row) => [row.amount, row.originalTaxIds])).toEqual([
      [21, []],
      [12, []],
      [6, []],
      [0, [9n]],
    ]);
  });
});

describe('beVatDisabledPlan (res_company.py:27-67)', () => {
  test('disabled: activates the no-subject position and the ND taxes', () => {
    const plan = beVatDisabledPlan(company(), taxes, chart);
    expect(plan).not.toBeNull();
    expect(plan?.noSubjectToVatFiscalPosition).toEqual({
      xmlid: BE_NO_SUBJECT_TO_VAT_FISCAL_POSITION_XMLID,
      active: true,
      taxIdsActive: true,
    });
    expect(plan?.otherFiscalPositionsActive).toBe(false);
    expect(plan?.purchaseReceiptFiscalPositionXmlid).toBe('fiscal_position_template_7');
    expect(plan?.purchaseTaxXmlid).toBe('attn_VAT-IN-21-ND');
    expect(plan?.vatDisabledPurchaseTaxesActive).toBe(true);
  });

  test('enabled: restores the chart defaults and deactivates the ND taxes', () => {
    const plan = beVatDisabledPlan(company({ vatDisabled: false }), taxes, chart);
    expect(plan?.noSubjectToVatFiscalPosition.active).toBe(false);
    expect(plan?.noSubjectToVatFiscalPosition.taxIdsActive).toBe(false);
    expect(plan?.otherFiscalPositionsActive).toBe(true);
    expect(plan?.purchaseReceiptFiscalPositionXmlid).toBe('fiscal_position_template_6');
    expect(plan?.purchaseTaxXmlid).toBe('attn_VAT-IN-V81-21');
    expect(plan?.vatDisabledPurchaseTaxesActive).toBe(false);
  });

  test('original tax ids are assigned whatever the flag value', () => {
    const disabled = beVatDisabledPlan(company(), taxes, chart);
    const enabled = beVatDisabledPlan(company({ vatDisabled: false }), taxes, chart);
    expect(disabled?.purchaseTaxReplacements).toEqual(enabled?.purchaseTaxReplacements);
  });

  test('the filter excludes other companies', () => {
    expect(beVatDisabledPlan(company({ fiscalCountryCode: 'FR' }), taxes, chart)).toBeNull();
    expect(beVatDisabledPlan(company({ chartTemplate: null }), taxes, chart)).toBeNull();
    expect(beVatDisabledPlan(company({ vatDisabledAvailable: false }), taxes, chart)).toBeNull();
  });
});
