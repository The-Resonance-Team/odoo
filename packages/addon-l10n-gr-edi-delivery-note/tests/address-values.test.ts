import { describe, expect, test } from 'bun:test';

import {
  pickingAddressValues,
  type DeliveryNoteParty,
} from '@odoo/addon-l10n-gr-edi-delivery-note';

// Ported from odoo-old/addons/l10n_gr_edi_delivery_note/models/stock_picking.py
// :201-250 (Odoo 20). The addon has no unit test for the address values;
// expected values are transcribed from the source.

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
  branchNumber: 2,
  name: 'Greek Partner',
  street: 'Othonos 2',
  zip: '10557',
  city: 'Athens',
};

describe('pickingAddressValues (stock_picking.py:201-250)', () => {
  test('writes every address key', () => {
    expect(pickingAddressValues({ company, partner })).toEqual({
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
      counterpart_branch: 2,
      counterpart_name: 'Greek Partner',
      counterpart_street: 'Othonos',
      counterpart_number: '2',
      counterpart_postal_code: '10557',
      counterpart_city: 'Athens',
    });
  });

  test('EL and GR are removed from every occurrence', () => {
    const values = pickingAddressValues({
      company: { ...company, vat: 'ELELGR047747270' },
      partner: { ...partner, vat: 'GR047747210' },
    });
    expect(values.issuer_vat_number).toBe('047747270');
    expect(values.counterpart_vat).toBe('047747210');
  });

  test('a branch number defaults to 0', () => {
    const values = pickingAddressValues({
      company: { ...company, branchNumber: null },
      partner: { ...partner, branchNumber: 0 },
    });
    expect(values.issuer_branch).toBe(0);
    expect(values.counterpart_branch).toBe(0);
  });

  test('an empty city becomes null, a missing street number stays empty', () => {
    const values = pickingAddressValues({
      company: { ...company, street: 'Akti Miaouli', city: null },
      partner: { ...partner, street: '', city: '' },
    });
    expect(values.issuer_number).toBe('');
    expect(values.issuer_city).toBeNull();
    expect(values.counterpart_street).toBe('');
    expect(values.counterpart_number).toBe('');
    expect(values.counterpart_city).toBeNull();
  });

  test('names are kept as Unicode (the ISO-8859-7 encoding is a gap)', () => {
    const values = pickingAddressValues({
      company: { ...company, name: 'Ελληνική Εταιρεία' },
      partner: { ...partner, name: 'Πελάτης' },
    });
    expect(values.issuer_name).toBe('Ελληνική Εταιρεία');
    expect(values.counterpart_name).toBe('Πελάτης');
  });
});
