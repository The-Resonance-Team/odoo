import { describe, expect, test } from 'bun:test';

import { hasTrackingFieldAccess, hasTrackingFreeFieldAccess } from '../index';

// Odoo 20 source: odoo-old/addons/mail_tracking/models/mail_tracking_value.py:
// _filter_has_field_access:29-44, _filter_free_field_access:46-56.

const partnerName = { model: 'res.partner', name: 'name' };

describe('hasTrackingFieldAccess', () => {
  test('an unlinked tracking is readable only by system users', () => {
    expect(
      hasTrackingFieldAccess({
        field: null,
        isSystem: true,
        fieldExists: false,
        canReadField: false,
      }),
    ).toBe(true);
    expect(
      hasTrackingFieldAccess({
        field: null,
        isSystem: false,
        fieldExists: false,
        canReadField: false,
      }),
    ).toBe(false);
  });

  test('a linked tracking follows the field read access', () => {
    expect(
      hasTrackingFieldAccess({
        field: partnerName,
        isSystem: false,
        fieldExists: true,
        canReadField: true,
      }),
    ).toBe(true);
    expect(
      hasTrackingFieldAccess({
        field: partnerName,
        isSystem: false,
        fieldExists: true,
        canReadField: false,
      }),
    ).toBe(false);
  });

  test('a missing field is not readable even for a system user', () => {
    expect(
      hasTrackingFieldAccess({
        field: partnerName,
        isSystem: true,
        fieldExists: false,
        canReadField: true,
      }),
    ).toBe(false);
  });

  test('system status does not bypass the access of an existing field', () => {
    expect(
      hasTrackingFieldAccess({
        field: partnerName,
        isSystem: true,
        fieldExists: true,
        canReadField: false,
      }),
    ).toBe(false);
  });
});

describe('hasTrackingFreeFieldAccess', () => {
  test('an existing field without groups is free', () => {
    expect(
      hasTrackingFreeFieldAccess({ field: partnerName, fieldExists: true, hasGroups: false }),
    ).toBe(true);
  });

  test('an access group restricts the field', () => {
    expect(
      hasTrackingFreeFieldAccess({ field: partnerName, fieldExists: true, hasGroups: true }),
    ).toBe(false);
  });

  test('an unlinked or missing field is never free', () => {
    expect(hasTrackingFreeFieldAccess({ field: null, fieldExists: true, hasGroups: false })).toBe(
      false,
    );
    expect(
      hasTrackingFreeFieldAccess({ field: partnerName, fieldExists: false, hasGroups: false }),
    ).toBe(false);
  });
});
