import { describe, expect, test } from 'bun:test';

import {
  adjustTaxTotalsForSelfInvoice,
  gstPostingIssue,
  startingSequence,
  type SelfInvoiceTaxLine,
} from '@odoo/addon-l10n-in';

describe('self-invoice tax totals', () => {
  const totals = {
    totalAmountCurrency: 1000,
    totalAmount: 1000,
    subtotals: [
      {
        name: 'Untaxed Amount',
        taxGroups: [{ id: 1, groupName: 'GST 18%', taxAmountCurrency: 90, taxAmount: 90 }],
      },
      {
        name: 'Other',
        taxGroups: [{ id: 2, groupName: 'Exempt', taxAmountCurrency: 0, taxAmount: 0 }],
      },
    ],
  };
  const lines: SelfInvoiceTaxLine[] = [
    { taxGroupId: 1, amountCurrency: 90, balance: 90, taxLineReverseCharge: true },
    { taxGroupId: 1, amountCurrency: -90, balance: -90, taxLineReverseCharge: true },
    { taxGroupId: 1, amountCurrency: 45, balance: 45, taxLineReverseCharge: true },
    { taxGroupId: 2, amountCurrency: 10, balance: 10, taxLineReverseCharge: false },
  ];

  test('reverse-charge groups show the positive side and raise the total', () => {
    const adjusted = adjustTaxTotalsForSelfInvoice(totals, lines);
    expect(adjusted.totalAmountCurrency).toBe(1135);
    expect(adjusted.totalAmount).toBe(1135);
    expect(adjusted.subtotals[0]!.taxGroups[0]!.taxAmountCurrency).toBe(135);
    expect(adjusted.subtotals[0]!.taxGroups[0]!.taxAmount).toBe(135);
    expect(adjusted.subtotals[1]!.taxGroups[0]!.taxAmountCurrency).toBe(0);
    // Other fields survive the deep copy.
    expect(adjusted.subtotals[0]!.name).toBe('Untaxed Amount');
  });

  test('the input is deep-copied, not mutated', () => {
    adjustTaxTotalsForSelfInvoice(totals, lines);
    expect(totals.totalAmountCurrency).toBe(1000);
    expect(totals.subtotals[0]!.taxGroups[0]!.taxAmountCurrency).toBe(90);
  });
});

describe('self-invoice starting sequence', () => {
  test('a self invoice starts at journal/year/0000', () => {
    expect(startingSequence({ selfInvoice: true, journalCode: 'SELF', yearPart: '25-26' })).toBe(
      'SELF/25-26/0000',
    );
  });

  test('other invoices keep the standard sequence', () => {
    expect(startingSequence({ selfInvoice: false, journalCode: 'SELF', yearPart: '25-26' })).toBe(
      null,
    );
  });
});

describe('GST posting checks', () => {
  const base = {
    countryCode: 'IN',
    registrationType: 'regular' as const,
    isSaleDocument: true,
    placeOfSupplyState: { tin: '24', name: 'Gujarat' },
    companyStateId: 24,
    companyName: 'Odoo In Pvt Ltd',
    partnerVat: '24ABCPM8965E1ZE',
    partnerName: 'Partner',
    partnerId: 7,
    gstTreatment: 'regular' as const,
    gstTreatmentLabels: { regular: 'Registered Business - Regular' },
  };

  test('a complete move may post', () => {
    expect(gstPostingIssue(base)).toBe(null);
  });

  test('a place of supply without TIN is refused', () => {
    expect(
      gstPostingIssue({ ...base, placeOfSupplyState: { tin: null, name: 'Nowhere' } }),
    ).toEqual({
      code: 'invalid-place-of-supply-tin',
      stateName: 'Nowhere',
    });
  });

  test('a company without state is refused', () => {
    expect(gstPostingIssue({ ...base, companyStateId: null })).toEqual({
      code: 'company-state-missing',
      companyName: 'Odoo In Pvt Ltd',
    });
  });

  test('regulated treatments require the partner GSTIN', () => {
    expect(gstPostingIssue({ ...base, partnerVat: null })).toEqual({
      code: 'partner-gstin-required',
      partnerName: 'Partner',
      partnerId: 7,
      treatmentLabel: 'Registered Business - Regular',
    });
    expect(gstPostingIssue({ ...base, partnerVat: null, gstTreatment: 'consumer' })).toBe(null);
    expect(
      gstPostingIssue({ ...base, partnerVat: null, gstTreatment: 'deemed_export' })?.code,
    ).toBe('partner-gstin-required');
  });

  test('non-Indian, non-registered and non-sale moves are not checked', () => {
    expect(gstPostingIssue({ ...base, countryCode: 'US', placeOfSupplyState: null })).toBe(null);
    expect(gstPostingIssue({ ...base, registrationType: null, placeOfSupplyState: null })).toBe(
      null,
    );
    expect(gstPostingIssue({ ...base, isSaleDocument: false, placeOfSupplyState: null })).toBe(
      null,
    );
  });
});
