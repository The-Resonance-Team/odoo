import { describe, expect, test } from 'bun:test';

import {
  getMonetaryTotalNode,
  getAllowanceChargeNodes,
  getLineInvoicePeriod,
  getInvoicePeriodNode,
  getInvoiceNoteNode,
  getReferencedDocumentNodes,
  getPartnerValsNode,
  getDeliveryNode,
  getLineNode,
} from '../index';

describe('monetary total (pdp_flow_xml_builder.py:451-467)', () => {
  test('fixed charges are added to the untaxed amount and removed from the tax', () => {
    expect(
      getMonetaryTotalNode({
        amountUntaxed: 1000,
        amountTaxSigned: 200,
        fixedTaxLineBalances: [-20],
        fixedTaxLineAmountCurrencies: [-20],
        usesForeignVat: false,
      }),
    ).toEqual({
      TaxExclusiveAmount: { _text: 1020 },
      TaxAmount: { _text: 180, CurrencyCode: 'EUR' },
    });
  });

  test('a foreign VAT registration reports no tax', () => {
    expect(
      getMonetaryTotalNode({
        amountUntaxed: 1000,
        amountTaxSigned: 200,
        fixedTaxLineBalances: [],
        fixedTaxLineAmountCurrencies: [],
        usesForeignVat: true,
      }),
    ).toEqual({
      TaxExclusiveAmount: { _text: 1000 },
      TaxAmount: { _text: 0, CurrencyCode: 'EUR' },
    });
  });
});

describe('allowance charges (pdp_flow_xml_builder.py:430-450)', () => {
  const line = { discount: 10, priceUnit: 100, quantity: 2, vatTaxes: [{ id: 1, amount: 20 }] };

  test('one discount node per VAT tax', () => {
    expect(
      getAllowanceChargeNodes({ lines: [line], usesForeignVat: false, getTaxCode: () => 'S' }),
    ).toEqual([
      {
        Amount: { _text: 20 },
        TaxCategoryCode: { _text: 'S' },
        TaxPercent: { _text: 20 },
        ChargeIndicator: 'false',
      },
    ]);
  });

  test('a line without VAT still gets a zero-rate discount node', () => {
    const nodes = getAllowanceChargeNodes({
      lines: [{ ...line, vatTaxes: [] }],
      usesForeignVat: false,
      getTaxCode: () => 'E',
    });
    expect(nodes).toHaveLength(1);
    expect(nodes[0].TaxCategoryCode).toEqual({ _text: 'E' });
    expect(nodes[0].TaxPercent).toEqual({ _text: 0 });
  });

  test('foreign VAT forces category S and a zero percent', () => {
    const nodes = getAllowanceChargeNodes({
      lines: [line],
      usesForeignVat: true,
      getTaxCode: () => 'E',
    });
    expect(nodes[0].TaxCategoryCode).toEqual({ _text: 'S' });
    expect(nodes[0].TaxPercent).toEqual({ _text: 0 });
  });

  test('lines with a zero component are skipped', () => {
    expect(
      getAllowanceChargeNodes({
        lines: [{ ...line, discount: 0 }],
        usesForeignVat: false,
        getTaxCode: () => 'S',
      }),
    ).toEqual([]);
  });
});

describe('invoice period (pdp_flow_xml_builder.py:372-398)', () => {
  test('a line period needs the deferred fields and both dates', () => {
    expect(
      getLineInvoicePeriod({
        hasDeferredFields: true,
        deferredStartDate: '2025-01-01',
        deferredEndDate: '2025-01-31',
      }),
    ).toEqual({ startDate: '2025-01-01', endDate: '2025-01-31' });
    expect(getLineInvoicePeriod({ hasDeferredFields: false })).toEqual({});
    expect(
      getLineInvoicePeriod({ hasDeferredFields: true, deferredStartDate: '2025-01-01' }),
    ).toEqual({});
  });

  test('the invoice period covers all product lines only', () => {
    expect(
      getInvoicePeriodNode({
        lines: [
          {
            displayType: 'product',
            hasDeferredFields: true,
            deferredStartDate: '2025-01-01',
            deferredEndDate: '2025-01-31',
          },
          {
            displayType: 'product',
            hasDeferredFields: true,
            deferredStartDate: '2025-02-05',
            deferredEndDate: '2025-02-10',
          },
          { displayType: 'note', hasDeferredFields: false },
        ],
      }),
    ).toEqual({ StartDate: { _text: '20250101' }, EndDate: { _text: '20250210' } });
    expect(
      getInvoicePeriodNode({
        lines: [
          {
            displayType: 'product',
            hasDeferredFields: true,
            deferredStartDate: '2025-01-01',
            deferredEndDate: '2025-01-31',
          },
          { displayType: 'product', hasDeferredFields: false },
        ],
      }),
    ).toBeNull();
    expect(getInvoicePeriodNode({ lines: [] })).toBeNull();
  });
});

describe('notes, references and parties (pdp_flow_xml_builder.py:292-371,399-415)', () => {
  test('the narration note is AAB and capped at 1024', () => {
    expect(getInvoiceNoteNode('  hello  ')).toEqual({
      Subject: { _text: 'AAB' },
      Content: { _text: 'hello' },
    });
    expect(getInvoiceNoteNode(null)).toBeNull();
    const long = getInvoiceNoteNode('x'.repeat(1025));
    expect(long).not.toBeNull();
    expect(((long!.Content as Record<string, unknown>)._text as string).length).toBe(1024);
  });

  test('referenced documents keep name and formatted date', () => {
    expect(getReferencedDocumentNodes([{ name: 'INV/1', date: '2025-01-01' }])).toEqual([
      { ID: { _text: 'INV/1' }, IssueDate: { _text: '20250101' } },
    ]);
  });

  test('partner values carry the identifier, VAT and mapped country', () => {
    expect(
      getPartnerValsNode({
        countryCode: 'GP',
        flow10Identifier: { scheme: '0002', identifier: '968515759' },
        vat: 'FR23334175221',
      }),
    ).toEqual({
      CompanyId: { _text: '968515759', schemeId: '0002' },
      TaxRegistrationId: { _text: 'FR23334175221', qualifyingId: 'VAT' },
      PostalAddress: { CountryId: { _text: 'FR' } },
    });
    expect(
      getPartnerValsNode({
        countryCode: 'BE',
        flow10Identifier: { scheme: null, identifier: null },
        vat: 'X',
      }),
    ).toEqual({
      CompanyId: { _text: '', schemeId: null },
      PostalAddress: { CountryId: { _text: 'BE' } },
    });
  });

  test('delivery node is present only with a shipping partner', () => {
    expect(getDeliveryNode({ hasShippingPartner: false, date: '2025-01-01' })).toBeNull();
    expect(
      getDeliveryNode({
        hasShippingPartner: true,
        street: 'Rue 1',
        street2: 'Bat A',
        city: 'Paris',
        zip: '75001',
        stateName: 'Ile-de-France',
        countryCode: 'gp',
        date: '2025-01-01',
      }),
    ).toEqual({
      Date: { _text: '20250101' },
      Location: {
        LineOne: { _text: 'Rue 1' },
        LineTwo: { _text: 'Bat A' },
        CityName: { _text: 'Paris' },
        PostalZone: { _text: '75001' },
        CountrySubentity: { _text: 'Ile-de-France' },
        CountryId: { _text: 'FR' },
      },
    });
  });
});

describe('invoice line node (pdp_flow_xml_builder.py:581-642)', () => {
  const base = {
    quantity: 3,
    uomUneceCode: 'C62',
    hasSaleLineIdsField: false,
    saleLineMoves: [],
    today: '2025-09-15',
    period: {},
    taxResultTaxes: [{ id: 3, amount: -5 }],
    fixedTaxIds: new Set([3]),
    priceUnit: 100,
    discount: 10,
    displayName: 'Product A',
  };

  test('quantity, fixed charges and the discounted price', () => {
    expect(getLineNode(base)).toEqual({
      BilledQuantity: { _text: 3, UnitCode: 'C62' },
      AllowanceCharge: [{ Amount: { _text: 5 }, ChargeIndicator: 'true' }],
      Price: {
        PriceAmount: { _text: 90 },
        AllowanceChargeAmount: { _text: 10 },
        AllowanceChargeBaseAmount: { _text: 100 },
      },
      Product: { Name: { _text: 'Product A' } },
    });
  });

  test('a zero discount omits the allowance amount', () => {
    const node = getLineNode({ ...base, discount: 0 });
    expect(node.Price).toEqual({
      PriceAmount: { _text: 100 },
      AllowanceChargeBaseAmount: { _text: 100 },
    });
  });

  test('the first posted previous invoice is referenced', () => {
    const node = getLineNode({
      ...base,
      hasSaleLineIdsField: true,
      saleLineMoves: [
        { name: 'INV/2', date: '2025-02-01', isCurrentMove: false, state: 'posted' },
        { name: 'INV/1', date: '2025-01-01', isCurrentMove: false, state: 'posted' },
        { name: 'INV/3', date: '2024-01-01', isCurrentMove: false, state: 'draft' },
        { name: 'INV/4', date: '2024-01-01', isCurrentMove: true, state: 'posted' },
      ],
    });
    expect(node.ReferencedDocument).toEqual({
      ID: { _text: 'INV/1' },
      IssueDate: { _text: '20250101' },
    });
  });

  test('a null reference date sorts with today', () => {
    const node = getLineNode({
      ...base,
      hasSaleLineIdsField: true,
      saleLineMoves: [
        { name: 'INV/0', date: null, isCurrentMove: false, state: 'posted' },
        { name: 'INV/2', date: '2025-10-01', isCurrentMove: false, state: 'posted' },
      ],
    });
    expect(node.ReferencedDocument).toEqual({
      ID: { _text: 'INV/0' },
      IssueDate: { _text: '' },
    });
  });

  test('the period is added when both dates exist', () => {
    const node = getLineNode({
      ...base,
      period: { startDate: '2025-01-01', endDate: '2025-01-31' },
    });
    expect(node.InvoicePeriod).toEqual({
      StartDate: { _text: '20250101' },
      EndDate: { _text: '20250131' },
    });
  });
});
