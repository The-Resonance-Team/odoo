import { describe, expect, test } from 'bun:test';

import {
  SALE_ADDRESS_CELL_LABELS,
  SALE_ADDRESS_CONTACT_FIELDS,
  saleAddressBlockPlan,
  type SaleAddressBlockInput,
  type SaleAddressPartner,
} from '../index';

// Expected values are transcribed from the Odoo 20 template:
// l10n_din5008_sale/report/din5008_sale_templates.xml:52-91.

const partner = (id: number, vat: string | null = null): SaleAddressPartner => ({ id, vat });

const block = (overrides: Partial<SaleAddressBlockInput> = {}): SaleAddressBlockInput => ({
  model: 'sale.order',
  ...overrides,
});

describe('saleAddressBlockPlan', () => {
  test('a proforma shows the delivery cell and a beneficiary for another invoice partner (:58-70)', () => {
    expect(
      saleAddressBlockPlan(
        block({
          proforma: true,
          commercialPartner: partner(1, 'DE123'),
          invoicePartner: partner(2),
          deliveryPartner: partner(3),
        }),
      ),
    ).toEqual({
      showRow: true,
      cells: [
        {
          kind: 'shipping',
          label: 'Shipping Address:',
          partnerId: 3,
          taxIdentifier: null,
        },
        {
          kind: 'beneficiary',
          label: 'Beneficiary:',
          partnerId: 1,
          taxIdentifier: { label: 'Tax ID', value: 'DE123' },
        },
      ],
    });
  });

  test('the proforma cells skip a partner equal to the commercial one (:59,63)', () => {
    expect(
      saleAddressBlockPlan(
        block({
          proforma: true,
          commercialPartner: partner(1),
          invoicePartner: partner(1),
          deliveryPartner: partner(1),
        }),
      ),
    ).toEqual({ showRow: true, cells: [] });
  });

  test('the beneficiary VAT line uses the fiscal country label (:66-69)', () => {
    const plan = saleAddressBlockPlan(
      block({
        proforma: true,
        commercialPartner: partner(1, 'DE123'),
        invoicePartner: partner(2),
        deliveryPartner: partner(1),
        vatLabel: 'USt-IdNr.',
      }),
    );
    expect(plan.cells).toEqual([
      {
        kind: 'beneficiary',
        label: 'Beneficiary:',
        partnerId: 1,
        taxIdentifier: { label: 'USt-IdNr.', value: 'DE123' },
      },
    ]);
  });

  test('the beneficiary VAT line needs the commercial partner VAT (:66)', () => {
    const plan = saleAddressBlockPlan(
      block({
        proforma: true,
        commercialPartner: partner(1),
        invoicePartner: partner(2),
        deliveryPartner: partner(1),
      }),
    );
    expect(plan.cells).toEqual([
      { kind: 'beneficiary', label: 'Beneficiary:', partnerId: 1, taxIdentifier: null },
    ]);
  });

  test('three equal partners render the row with no cell (:53,72)', () => {
    expect(
      saleAddressBlockPlan(
        block({
          commercialPartner: partner(1),
          invoicePartner: partner(1),
          deliveryPartner: partner(1),
        }),
      ),
    ).toEqual({ showRow: true, cells: [] });
  });

  test('one combined cell when invoice and delivery are equal (:73-78)', () => {
    expect(
      saleAddressBlockPlan(
        block({
          commercialPartner: partner(1),
          invoicePartner: partner(2),
          deliveryPartner: partner(2),
        }),
      ),
    ).toEqual({
      showRow: true,
      cells: [
        {
          kind: 'invoicing-and-shipping',
          label: 'Invoicing and Shipping Address:',
          partnerId: 2,
          taxIdentifier: null,
        },
      ],
    });
  });

  test('separate cells when invoice and delivery differ (:79-88)', () => {
    expect(
      saleAddressBlockPlan(
        block({
          commercialPartner: partner(1),
          invoicePartner: partner(2),
          deliveryPartner: partner(3),
        }),
      ),
    ).toEqual({
      showRow: true,
      cells: [
        { kind: 'shipping', label: 'Shipping Address:', partnerId: 3, taxIdentifier: null },
        { kind: 'invoicing', label: 'Invoicing Address:', partnerId: 2, taxIdentifier: null },
      ],
    });
  });

  test('the outer condition is "either partner differs" (:72)', () => {
    expect(
      saleAddressBlockPlan(
        block({
          commercialPartner: partner(1),
          invoicePartner: partner(1),
          deliveryPartner: partner(3),
        }),
      ).cells,
    ).toEqual([
      { kind: 'shipping', label: 'Shipping Address:', partnerId: 3, taxIdentifier: null },
      { kind: 'invoicing', label: 'Invoicing Address:', partnerId: 1, taxIdentifier: null },
    ]);
  });

  test('two empty partners compare equal, like empty recordsets (:73)', () => {
    const plan = saleAddressBlockPlan(
      block({ commercialPartner: partner(1), invoicePartner: null, deliveryPartner: null }),
    );
    expect(plan.cells).toEqual([
      {
        kind: 'invoicing-and-shipping',
        label: 'Invoicing and Shipping Address:',
        partnerId: null,
        taxIdentifier: null,
      },
    ]);
  });

  test('another model or no record renders no row (:53)', () => {
    expect(
      saleAddressBlockPlan({ model: 'sale.order.line', commercialPartner: partner(1) }),
    ).toEqual({ showRow: false, cells: [] });
    expect(saleAddressBlockPlan(null)).toEqual({ showRow: false, cells: [] });
    expect(saleAddressBlockPlan(undefined)).toEqual({ showRow: false, cells: [] });
  });

  test('the contact widget asks for address, name and phone (:61,65,76,82,86)', () => {
    expect(SALE_ADDRESS_CONTACT_FIELDS).toEqual(['address', 'name', 'phone']);
  });

  test('the labels are the Odoo source strings (:60,64,75,81,85)', () => {
    expect(SALE_ADDRESS_CELL_LABELS).toEqual({
      shipping: 'Shipping Address:',
      beneficiary: 'Beneficiary:',
      'invoicing-and-shipping': 'Invoicing and Shipping Address:',
      invoicing: 'Invoicing Address:',
    });
  });
});
