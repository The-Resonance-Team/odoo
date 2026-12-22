import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_VAT_LABEL,
  mainAddressPlan,
  type MainAddressInput,
  type SaleAddressPartner,
} from '../index';

// Expected values are transcribed from the Odoo 20 template:
// l10n_din5008_sale/report/din5008_sale_order_layout.xml:4-27.

const partner = (id: number, vat: string | null = null): SaleAddressPartner => ({ id, vat });

const main = (overrides: Partial<MainAddressInput> = {}): MainAddressInput => ({
  model: 'sale.order',
  ...overrides,
});

describe('mainAddressPlan', () => {
  test('another model or no order partner renders no override (:6)', () => {
    expect(mainAddressPlan({ model: 'sale.order.line', partner: partner(1, 'DE1') })).toEqual({
      showOverride: false,
      addressPartnerId: null,
      taxIdentifier: null,
    });
    expect(mainAddressPlan(main())).toEqual({
      showOverride: false,
      addressPartnerId: null,
      taxIdentifier: null,
    });
    expect(mainAddressPlan(null)).toEqual({
      showOverride: false,
      addressPartnerId: null,
      taxIdentifier: null,
    });
  });

  test('without proforma the order partner renders with its VAT (:16-22)', () => {
    expect(
      mainAddressPlan(main({ partner: partner(1, 'DE1'), invoicePartner: partner(2, 'DE2') })),
    ).toEqual({
      showOverride: true,
      addressPartnerId: 1,
      taxIdentifier: { label: 'Tax ID', value: 'DE1' },
    });
  });

  test('without proforma a partner without VAT renders no VAT line (:19)', () => {
    expect(mainAddressPlan(main({ partner: partner(1) }))).toEqual({
      showOverride: true,
      addressPartnerId: 1,
      taxIdentifier: null,
    });
  });

  test('a proforma renders the invoice partner (:8-10)', () => {
    expect(
      mainAddressPlan(
        main({
          proforma: true,
          partner: partner(1, 'DE1'),
          invoicePartner: partner(2, 'DE2'),
          commercialPartnerOfPartner: partner(2),
        }),
      ),
    ).toEqual({
      showOverride: true,
      addressPartnerId: 2,
      taxIdentifier: { label: 'Tax ID', value: 'DE2' },
    });
  });

  test('the proforma VAT line needs the invoice partner to be the commercial entity (:11)', () => {
    expect(
      mainAddressPlan(
        main({
          proforma: true,
          partner: partner(1),
          invoicePartner: partner(2, 'DE2'),
          commercialPartnerOfPartner: partner(3),
        }),
      ),
    ).toEqual({ showOverride: true, addressPartnerId: 2, taxIdentifier: null });
  });

  test('the proforma VAT line needs the invoice partner VAT (:11)', () => {
    expect(
      mainAddressPlan(
        main({
          proforma: true,
          partner: partner(1),
          invoicePartner: partner(2),
          commercialPartnerOfPartner: partner(2),
        }),
      ),
    ).toEqual({ showOverride: true, addressPartnerId: 2, taxIdentifier: null });
  });

  test('a proforma with no invoice partner renders an empty address (:9)', () => {
    expect(
      mainAddressPlan(main({ proforma: true, partner: partner(1), invoicePartner: null })),
    ).toEqual({ showOverride: true, addressPartnerId: null, taxIdentifier: null });
  });

  test('the fiscal country label replaces the Tax ID fallback (:12,20)', () => {
    expect(
      mainAddressPlan(main({ partner: partner(1, 'DE1'), vatLabel: 'USt-IdNr.' })).taxIdentifier,
    ).toEqual({ label: 'USt-IdNr.', value: 'DE1' });
    expect(DEFAULT_VAT_LABEL).toBe('Tax ID');
  });
});
