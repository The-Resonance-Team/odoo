import { describe, expect, test } from 'bun:test';

import {
  CONTACTS_MENU_XMLID,
  PARTNER_TAG_CLASSNAME_HELP,
  PARTNER_TAG_CLASSNAME_SELECTION,
  PARTNER_TAG_DEFAULTS,
  PARTNER_TAG_FIELDS,
} from '../index';

// Odoo source: odoo-old/addons/website_customer/models/res_partner.py:10-40.

describe('res.partner.tag metadata', () => {
  test('get_selection_class title-cases the five bootstrap classnames (:29-32)', () => {
    expect(PARTNER_TAG_CLASSNAME_SELECTION).toEqual([
      ['info', 'Info'],
      ['primary', 'Primary'],
      ['success', 'Success'],
      ['warning', 'Warning'],
      ['danger', 'Danger'],
    ]);
  });

  test('field defaults: classname info, active true, published true (:36-40)', () => {
    expect(PARTNER_TAG_DEFAULTS).toEqual({
      classname: 'info',
      active: true,
      isPublished: true,
    });
  });

  test('the field list keeps the source order and flags (:34-37)', () => {
    expect(PARTNER_TAG_FIELDS.map((field) => field.name)).toEqual([
      'name',
      'partner_ids',
      'classname',
      'active',
    ]);
    expect(PARTNER_TAG_FIELDS[0]).toEqual({
      name: 'name',
      type: 'char',
      required: true,
      translate: true,
    });
    expect(PARTNER_TAG_FIELDS[1]).toEqual({
      name: 'partner_ids',
      type: 'many2many',
      comodel: 'res.partner',
    });
    expect(PARTNER_TAG_FIELDS[2]).toEqual({ name: 'classname', type: 'selection', required: true });
    expect(PARTNER_TAG_FIELDS[3]).toEqual({ name: 'active', type: 'boolean' });
  });

  test('the backend menu xmlid is contacts.menu_contacts (:19-20)', () => {
    expect(CONTACTS_MENU_XMLID).toBe('contacts.menu_contacts');
  });

  test('the classname help text is the English source (:36)', () => {
    expect(PARTNER_TAG_CLASSNAME_HELP).toBe('Bootstrap class to customize the color');
  });
});
