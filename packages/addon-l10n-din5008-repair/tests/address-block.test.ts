import { describe, expect, test } from 'bun:test';

import { ADDRESS_CONTACT_FIELDS, repairAddressBlockPlan, taxIdLabel } from '../index';

describe('repair address block', () => {
  test('a repair order with a partner shows the contact block and its VAT line', () => {
    const plan = repairAddressBlockPlan({
      _name: 'repair.order',
      partnerId: 7,
      partnerVat: 'FR23334175221',
      companyVatLabel: 'VAT',
    });
    expect(plan).toEqual({
      showAddressBlock: true,
      contactFields: ADDRESS_CONTACT_FIELDS,
      noMarker: true,
      showTaxId: true,
      taxIdLabel: 'VAT',
      taxId: 'FR23334175221',
    });
  });

  test('no partner hides the block and the VAT line', () => {
    const plan = repairAddressBlockPlan({ _name: 'repair.order', partnerVat: 'X' });
    expect(plan.showAddressBlock).toBe(false);
    expect(plan.showTaxId).toBe(false);
  });

  test('a partner without a VAT shows the block without the VAT line', () => {
    const plan = repairAddressBlockPlan({ _name: 'repair.order', partnerId: 7 });
    expect(plan.showAddressBlock).toBe(true);
    expect(plan.showTaxId).toBe(false);
    expect(plan.taxIdLabel).toBe('Tax ID');
  });

  test('another model hides everything', () => {
    expect(repairAddressBlockPlan({ _name: 'sale.order', partnerId: 7 }).showAddressBlock).toBe(
      false,
    );
  });

  test('the VAT label falls back to Tax ID', () => {
    expect(taxIdLabel('GST')).toBe('GST');
    expect(taxIdLabel(null)).toBe('Tax ID');
    expect(taxIdLabel('')).toBe('Tax ID');
  });
});
