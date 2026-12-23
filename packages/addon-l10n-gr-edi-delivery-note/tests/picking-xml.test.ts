import { describe, expect, test } from 'bun:test';

import {
  deliveryNoteReportValues,
  pickingDetailValues,
  pickingXmlValues,
  pickingsXmlValues,
  type DeliveryNoteParty,
  type DeliveryNotePickingInput,
} from '@odoo/addon-l10n-gr-edi-delivery-note';

// Ported from odoo-old/addons/l10n_gr_edi_delivery_note/models/stock_picking.py
// :182-316 (Odoo 20). The addon has no XML fixture for delivery notes;
// expected values are transcribed from the source literals and from the
// send tests' mocked myDATA URL (tests/test_mydata_delivery_note.py).

const company: DeliveryNoteParty = {
  vat: 'EL047747270',
  countryCode: 'GR',
  branchNumber: 0,
  name: 'My Greece Company',
  street: 'Akti Miaouli 10',
  zip: '18538',
  city: 'Piraeus',
};

const partner: DeliveryNoteParty = {
  vat: 'EL047747210',
  countryCode: 'GR',
  branchNumber: 0,
  name: 'Greek Partner',
  street: 'Othonos 2',
  zip: '10557',
  city: 'Athens',
};

const picking: DeliveryNotePickingInput = {
  id: 7,
  name: 'GWH/OUT/00001',
  dateDone: '2024-05-06 07:08:09',
  movePurpose: '1',
  otherMovePurpose: null,
  vehicleNumber: 'AB-123',
  loading: { street: 'Akti Miaouli', number: '10', zip: '18538', city: 'Piraeus' },
  delivery: { street: 'Othonos', number: '2', zip: '10557', city: 'Athens' },
  moves: [
    { quantity: 3, measurementUnit: '1', productName: 'Product A' },
    { quantity: 1.5, measurementUnit: '2', productName: 'Product B' },
  ],
  company,
  partner,
};

const iclsZero: { category: 'category3'; type: ''; amount: 0 }[] = [
  { category: 'category3', type: '', amount: 0 },
];

describe('pickingDetailValues (stock_picking.py:264-278)', () => {
  test('a physical item has zero amounts, VAT category 8 and category3 only', () => {
    expect(
      pickingDetailValues({
        lineNo: 2,
        quantity: 1.5,
        measurementUnit: '2',
        productName: 'Product B',
      }),
    ).toEqual({
      line_number: 2,
      quantity: 1.5,
      unit_of_measure: '2',
      item_description: 'Product B',
      net_value: 0,
      vat_amount: 0,
      vat_category: 8,
      icls: iclsZero,
    });
  });
});

describe('pickingXmlValues (stock_picking.py:252-316)', () => {
  test('builds the full delivery-note payload', () => {
    expect(pickingXmlValues(picking)).toEqual({
      header_series: 'GWH_OUT',
      header_aa: '00001',
      header_issue_date: '2024-05-06',
      header_dispatch_time: '07:08:09',
      header_invoice_type: '9.3',
      header_move_purpose: '1',
      header_other_move_purpose_title: null,
      header_vehicle_number: 'AB-123',
      loading_street: 'Akti Miaouli',
      loading_number: '10',
      loading_postal_code: '18538',
      loading_city: 'Piraeus',
      delivery_street: 'Othonos',
      delivery_number: '2',
      delivery_postal_code: '10557',
      delivery_city: 'Athens',
      details: [
        {
          line_number: 1,
          quantity: 3,
          unit_of_measure: '1',
          item_description: 'Product A',
          net_value: 0,
          vat_amount: 0,
          vat_category: 8,
          icls: iclsZero,
        },
        {
          line_number: 2,
          quantity: 1.5,
          unit_of_measure: '2',
          item_description: 'Product B',
          net_value: 0,
          vat_amount: 0,
          vat_category: 8,
          icls: iclsZero,
        },
      ],
      summary_total_net_value: 0,
      summary_total_vat_amount: 0,
      summary_total_withheld_amount: 0,
      summary_total_fees_amount: 0,
      summary_total_stamp_duty_amount: 0,
      summary_total_other_taxes_amount: 0,
      summary_total_deductions_amount: 0,
      summary_total_gross_value: 0,
      summary_icls: iclsZero,
      issuer_vat_number: '047747270',
      issuer_country: 'GR',
      issuer_branch: 0,
      issuer_name: 'My Greece Company',
      issuer_street: 'Akti Miaouli',
      issuer_number: '10',
      issuer_postal_code: '18538',
      issuer_city: 'Piraeus',
      counterpart_vat: '047747210',
      counterpart_country: 'GR',
      counterpart_branch: 0,
      counterpart_name: 'Greek Partner',
      counterpart_street: 'Othonos',
      counterpart_number: '2',
      counterpart_postal_code: '10557',
      counterpart_city: 'Athens',
    });
  });

  test('a Date is read in UTC, like the naive Odoo datetime', () => {
    const values = pickingXmlValues({
      ...picking,
      dateDone: new Date(Date.UTC(2024, 4, 6, 7, 8, 9)),
    });
    expect(values.header_issue_date).toBe('2024-05-06');
    expect(values.header_dispatch_time).toBe('07:08:09');
  });

  test('a name without / has an empty series', () => {
    const values = pickingXmlValues({ ...picking, name: 'OUT00001' });
    expect(values.header_series).toBe('');
    expect(values.header_aa).toBe('OUT00001');
  });

  test('an unset move purpose stays null', () => {
    const values = pickingXmlValues({
      ...picking,
      movePurpose: null,
      otherMovePurpose: null,
      vehicleNumber: null,
    });
    expect(values.header_move_purpose).toBeNull();
    expect(values.header_other_move_purpose_title).toBeNull();
    expect(values.header_vehicle_number).toBeNull();
  });
});

describe('pickingsXmlValues (stock_picking.py:259-316)', () => {
  test('processes the pickings in ascending id order', () => {
    const later = { ...picking, id: 9, name: 'GWH/OUT/00009' };
    const earlier = { ...picking, id: 3, name: 'GWH/OUT/00003' };
    expect(pickingsXmlValues([later, earlier]).invoice_values_list.map((v) => v.header_aa)).toEqual(
      ['00003', '00009'],
    );
  });

  test('no picking gives an empty list', () => {
    expect(pickingsXmlValues([])).toEqual({ invoice_values_list: [] });
  });
});

describe('deliveryNoteReportValues (stock_picking.py:182-199)', () => {
  test('a sent document adds the barcode URL and the mark', () => {
    expect(
      deliveryNoteReportValues({
        state: 'delivery_note_sent',
        mydataUrl: 'https://mydataapidev.aade.gr/404',
        mydataMark: '400001924190891',
      }),
    ).toEqual({
      barcode_src:
        '/report/barcode/?barcode_type=QR&quiet=0&value=https%3A%2F%2Fmydataapidev.aade.gr%2F404&width=180&height=180',
      mydata_mark: '400001924190891',
    });
  });

  test('the parameters follow Python urlencode (a tilde stays, a space is +)', () => {
    const values = deliveryNoteReportValues({
      state: 'delivery_note_sent',
      mydataUrl: 'https://example.com/a~b c',
      mydataMark: '1',
    });
    expect(values.barcode_src).toBe(
      '/report/barcode/?barcode_type=QR&quiet=0&value=https%3A%2F%2Fexample.com%2Fa~b+c&width=180&height=180',
    );
  });

  test('an unsent or missing document adds nothing', () => {
    expect(
      deliveryNoteReportValues({ state: 'delivery_note_error', mydataUrl: 'x', mydataMark: '1' }),
    ).toEqual({});
    expect(deliveryNoteReportValues(null)).toEqual({});
  });
});
