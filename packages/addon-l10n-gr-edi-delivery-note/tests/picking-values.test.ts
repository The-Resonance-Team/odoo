import { describe, expect, test } from 'bun:test';

import {
  defaultMovePurpose,
  deliveryAddressOnchange,
  isGreekCompany,
  loadingAddressOnchange,
  MOVE_PURPOSE_CODES,
  newPickingValues,
  otherMovePurposeOnchange,
  returnPickingValues,
  vehicleNumberOnchange,
} from '@odoo/addon-l10n-gr-edi-delivery-note';

// Ported from odoo-old/addons/l10n_gr_edi_delivery_note/models/stock_picking.py
// and models/stock_move.py (Odoo 20). The addon has no unit test for the
// onchanges or the new-picking values; expected values are transcribed from
// the source.

describe('isGreekCompany (stock_picking.py:81-84)', () => {
  test('is true only for a Greek fiscal country', () => {
    expect(isGreekCompany('GR')).toBe(true);
    expect(isGreekCompany('FR')).toBe(false);
    expect(isGreekCompany(null)).toBe(false);
    expect(isGreekCompany(undefined)).toBe(false);
  });
});

describe('MOVE_PURPOSE_CODES (stock_picking.py:43-69)', () => {
  test('has the 19 Odoo selection codes in order', () => {
    expect(MOVE_PURPOSE_CODES.join(',')).toBe(
      Array.from({ length: 19 }, (_, index) => String(index + 1)).join(','),
    );
  });
});

describe('defaultMovePurpose (stock_picking.py:12-13)', () => {
  test('a Greek company starts on 1 - Sale', () => {
    expect(defaultMovePurpose('GR')).toBe('1');
  });

  test('another company has no default', () => {
    expect(defaultMovePurpose('FR')).toBeNull();
    expect(defaultMovePurpose(null)).toBeNull();
  });
});

describe('otherMovePurposeOnchange (stock_picking.py:129-133)', () => {
  test('a purpose other than 19 clears the free text', () => {
    expect(otherMovePurposeOnchange('1', 'Some reason')).toBeNull();
    expect(otherMovePurposeOnchange(null, 'Some reason')).toBeNull();
  });

  test('purpose 19 keeps the free text', () => {
    expect(otherMovePurposeOnchange('19', 'Some reason')).toBe('Some reason');
  });

  test('an empty free text is kept empty', () => {
    expect(otherMovePurposeOnchange('1', null)).toBeNull();
    expect(otherMovePurposeOnchange('19', null)).toBeNull();
  });
});

const greekAddress = {
  state: 'assigned',
  countryCode: 'GR',
  street: 'Akti Miaouli 10',
  zip: '18538',
  city: 'Piraeus',
};

describe('loadingAddressOnchange (stock_picking.py:135-150)', () => {
  test('a Greek company splits its street and copies ZIP and city', () => {
    expect(loadingAddressOnchange(greekAddress)).toEqual({
      street: 'Akti Miaouli',
      number: '10',
      zip: '18538',
      city: 'Piraeus',
    });
  });

  test('a missing ZIP or city becomes the empty string', () => {
    expect(loadingAddressOnchange({ ...greekAddress, zip: null, city: null })).toEqual({
      street: 'Akti Miaouli',
      number: '10',
      zip: '',
      city: '',
    });
  });

  test('another company clears all four fields', () => {
    expect(loadingAddressOnchange({ ...greekAddress, countryCode: 'FR' })).toEqual({
      street: null,
      number: null,
      zip: null,
      city: null,
    });
  });

  test('a done picking is left untouched', () => {
    expect(loadingAddressOnchange({ ...greekAddress, state: 'done' })).toBeNull();
  });
});

describe('deliveryAddressOnchange (stock_picking.py:152-167)', () => {
  test('reads the partner address, with the same branches', () => {
    expect(
      deliveryAddressOnchange({
        ...greekAddress,
        street: 'Othonos 2',
        zip: '10557',
        city: 'Athens',
      }),
    ).toEqual({ street: 'Othonos', number: '2', zip: '10557', city: 'Athens' });
    expect(deliveryAddressOnchange({ ...greekAddress, street: 'Othonos' })).toEqual({
      street: 'Othonos',
      number: '',
      zip: '18538',
      city: 'Piraeus',
    });
    expect(deliveryAddressOnchange({ ...greekAddress, countryCode: null })).toEqual({
      street: null,
      number: null,
      zip: null,
      city: null,
    });
    expect(deliveryAddressOnchange({ ...greekAddress, state: 'done' })).toBeNull();
  });
});

describe('vehicleNumberOnchange (stock_picking.py:169-173)', () => {
  test('a non-Greek company clears the vehicle number', () => {
    expect(vehicleNumberOnchange(false, 'AB-123')).toBeNull();
  });

  test('a Greek company keeps it', () => {
    expect(vehicleNumberOnchange(true, 'AB-123')).toBe('AB-123');
  });

  test('an empty number stays empty', () => {
    expect(vehicleNumberOnchange(false, null)).toBeNull();
    expect(vehicleNumberOnchange(true, null)).toBeNull();
  });
});

describe('returnPickingValues (stock_picking.py:175-180)', () => {
  test('a Greek company forces move purpose 5 - Return', () => {
    expect(returnPickingValues({ partner_id: 7 }, 'GR')).toEqual({
      partner_id: 7,
      l10n_gr_edi_move_purpose: '5',
    });
  });

  test('another company keeps the base values', () => {
    expect(returnPickingValues({ partner_id: 7 }, 'FR')).toEqual({ partner_id: 7 });
  });
});

describe('newPickingValues (stock_move.py:33-50)', () => {
  const company = { street: 'Akti Miaouli 10', zip: '18538', city: 'Piraeus' };
  const partner = { street: 'Othonos 2', zip: '10557', city: 'Athens' };

  test('a Greek company fills both addresses from the split streets', () => {
    expect(newPickingValues({ origin: 'SO001' }, { countryCode: 'GR', company, partner })).toEqual({
      origin: 'SO001',
      l10n_gr_edi_loading_address_street: 'Akti Miaouli',
      l10n_gr_edi_loading_address_number: '10',
      l10n_gr_edi_loading_address_zip: '18538',
      l10n_gr_edi_loading_address_city: 'Piraeus',
      l10n_gr_edi_delivery_address_street: 'Othonos',
      l10n_gr_edi_delivery_address_number: '2',
      l10n_gr_edi_delivery_address_zip: '10557',
      l10n_gr_edi_delivery_address_city: 'Athens',
    });
  });

  test('a non-Greek company gets the base values unchanged', () => {
    expect(newPickingValues({ origin: 'SO001' }, { countryCode: 'FR', company, partner })).toEqual({
      origin: 'SO001',
    });
  });

  test('a missing ZIP or city is kept as null', () => {
    const values = newPickingValues(
      {},
      {
        countryCode: 'GR',
        company: { street: 'Akti Miaouli 10', zip: null, city: null },
        partner: { street: '', zip: null, city: null },
      },
    );
    expect(values.l10n_gr_edi_loading_address_zip).toBeNull();
    expect(values.l10n_gr_edi_loading_address_city).toBeNull();
    expect(values.l10n_gr_edi_delivery_address_street).toBe('');
    expect(values.l10n_gr_edi_delivery_address_number).toBe('');
  });
});
