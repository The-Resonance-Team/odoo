import { describe, expect, test } from 'bun:test';

import { pintSgInvoiceUuid } from '@odoo/addon-l10n-sg-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_sg_ubl_pint/models/account_move.py:9-15.
// Expected values computed with Python 3.13 uuid.uuid5.

const DATABASE_UUID = '12345678-1234-5678-1234-567812345678';
const OTHER_DATABASE_UUID = '2f9a4e6c-8b1d-4c3a-9e5f-1a2b3c4d5e6f';

describe('PINT SG document UUID (_l10n_sg_get_uuid)', () => {
  test('uuid5 of the database uuid and the move id', () => {
    expect(pintSgInvoiceUuid(DATABASE_UUID, 42)).toBe('bba85984-40cb-576d-be8f-3283ebb16412');
    expect(pintSgInvoiceUuid(OTHER_DATABASE_UUID, 7)).toBe('c86b585e-3db9-5425-9698-7e8447c7c68b');
  });

  test('the move id is str(id): number, bigint and string agree', () => {
    expect(pintSgInvoiceUuid(DATABASE_UUID, 42n)).toBe(pintSgInvoiceUuid(DATABASE_UUID, 42));
    expect(pintSgInvoiceUuid(DATABASE_UUID, '42')).toBe(pintSgInvoiceUuid(DATABASE_UUID, 42));
  });

  test('the result is a version 5 RFC 4122 uuid', () => {
    expect(pintSgInvoiceUuid(DATABASE_UUID, 1)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  test('another database uuid gives another document uuid', () => {
    expect(pintSgInvoiceUuid(OTHER_DATABASE_UUID, 42)).not.toBe(
      pintSgInvoiceUuid(DATABASE_UUID, 42),
    );
  });

  test('uuid.UUID accepted forms parse the same', () => {
    expect(pintSgInvoiceUuid('{12345678-1234-5678-1234-567812345678}', 42)).toBe(
      pintSgInvoiceUuid(DATABASE_UUID, 42),
    );
    expect(pintSgInvoiceUuid('urn:uuid:12345678-1234-5678-1234-567812345678', 42)).toBe(
      pintSgInvoiceUuid(DATABASE_UUID, 42),
    );
  });

  test('an invalid database uuid raises like uuid.UUID', () => {
    expect(() => pintSgInvoiceUuid('not-a-uuid', 42)).toThrow(
      'badly formed hexadecimal UUID string',
    );
  });
});
