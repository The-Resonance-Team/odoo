import { describe, expect, test } from 'bun:test';

import {
  pickingAlerts,
  pickingPreErrorDict,
  type PickingPreErrorInput,
} from '@odoo/addon-l10n-gr-edi-delivery-note';

// Ported from odoo-old/addons/l10n_gr_edi_delivery_note/models/stock_picking.py
// :318-391 (Odoo 20). The error keys and the missing-UoM message mirror
// tests/test_mydata_delivery_note.py (test_l10n_gr_edi_matching_uom and
// test_l10n_gr_edi_picking_pre_errors).

const clean: PickingPreErrorInput = {
  state: 'done',
  company: {
    hasAadeId: true,
    hasAadeKey: true,
    name: 'My Greece Company',
    street: 'Akti Miaouli 10',
    zip: '18538',
    city: 'Piraeus',
    vat: '047747270',
  },
  partner: {
    name: 'Greek Partner',
    street: 'Othonos 2',
    zip: '10557',
    city: 'Athens',
    vat: '047747210',
  },
  moves: [{ measurementUnit: '1' }],
};

describe('pickingPreErrorDict (stock_picking.py:318-391)', () => {
  test('a complete done delivery has no error', () => {
    expect(pickingPreErrorDict(clean)).toEqual({});
  });

  test('a not done picking is refused', () => {
    expect(pickingPreErrorDict({ ...clean, state: 'assigned' })).toEqual({
      l10n_gr_edi_picking_not_done: {
        message: 'myDATA: You can only send to myDATA from a done delivery order.',
      },
    });
  });

  test('the Odoo test scenario reports every missing company and partner field', () => {
    const errors = pickingPreErrorDict({
      ...clean,
      company: {
        ...clean.company,
        hasAadeId: false,
        street: 'Akti Miaouli',
        zip: null,
        vat: null,
      },
      partner: {
        ...clean.partner!,
        street: 'Akti Miaouli',
        zip: null,
        vat: null,
      },
    });
    expect(Object.keys(errors)).toEqual([
      'l10n_gr_edi_company_no_cred',
      'l10n_gr_edi_company_no_zip_city',
      'l10n_gr_edi_company_no_street',
      'l10n_gr_edi_company_no_vat',
      'l10n_gr_edi_partner_no_vat',
      'l10n_gr_edi_partner_no_zip_city',
      'l10n_gr_edi_partner_no_street',
    ]);
    expect(errors.l10n_gr_edi_company_no_cred).toEqual({
      message: 'myDATA: You need to set AADE ID and Key in the company settings.',
      target: 'gr_settings',
    });
    expect(errors.l10n_gr_edi_company_no_zip_city).toEqual({
      message: 'myDATA: Missing city and/or ZIP code on partner My Greece Company.',
      target: 'company',
    });
    expect(errors.l10n_gr_edi_company_no_street).toEqual({
      message: 'myDATA: Missing street and/or street number on company My Greece Company.',
      target: 'company',
    });
    expect(errors.l10n_gr_edi_company_no_vat).toEqual({
      message: 'myDATA: Missing VAT on company My Greece Company.',
      target: 'company',
    });
    expect(errors.l10n_gr_edi_partner_no_vat).toEqual({
      message: 'myDATA: Missing VAT on partner Greek Partner.',
      target: 'partner',
    });
    expect(errors.l10n_gr_edi_partner_no_zip_city).toEqual({
      message: 'myDATA: Missing city and/or ZIP code on partner Greek Partner.',
      target: 'partner',
    });
    expect(errors.l10n_gr_edi_partner_no_street).toEqual({
      message: 'myDATA: Missing street and/or street number on partner Greek Partner.',
      target: 'partner',
    });
  });

  test('a missing partner is reported once', () => {
    expect(Object.keys(pickingPreErrorDict({ ...clean, partner: null }))).toEqual([
      'l10n_gr_edi_no_partner',
    ]);
  });

  test('the AADE key is required as well', () => {
    const errors = pickingPreErrorDict({
      ...clean,
      company: { ...clean.company, hasAadeKey: false },
    });
    expect(errors.l10n_gr_edi_company_no_cred).toBeDefined();
  });

  test('alerts are the pre-errors only for a Greek done picking', () => {
    const preErrors = { l10n_gr_edi_company_no_vat: { message: 'x' } };
    expect(pickingAlerts({ isGreekCompany: true, state: 'done', preErrors })).toEqual(preErrors);
    expect(pickingAlerts({ isGreekCompany: true, state: 'assigned', preErrors })).toBeNull();
    expect(pickingAlerts({ isGreekCompany: false, state: 'done', preErrors })).toBeNull();
  });

  test('every move without a valid unit is reported by its 1-based position', () => {
    const errors = pickingPreErrorDict({
      ...clean,
      moves: [{ measurementUnit: '1' }, { measurementUnit: null }, { measurementUnit: null }],
    });
    expect(Object.keys(errors)).toEqual(['l10n_gr_edi_2_missing_uom', 'l10n_gr_edi_3_missing_uom']);
    expect(errors.l10n_gr_edi_2_missing_uom).toEqual({
      message:
        "myDATA: unit of measure on line 2 is invalid, please select between 'Units', 'kg', 'L', 'm', 'm²' or 'm³'",
    });
  });
});
