import { describe, expect, test } from 'bun:test';

import {
  calculateInvoiceHash,
  decryptAes128,
  calculatePasswordHash,
  calculateRequestSignature,
  navSoftwareId,
} from '@odoo/addon-l10n-hu-edi';

// Ported from odoo-old/addons/l10n_hu_edi/models/l10n_hu_edi_connection.py:397-438
// (Odoo 20). Expected digests were computed independently with Python's
// hashlib, the algorithm Odoo uses.

describe('NAV request signing', () => {
  test('_calculate_password_hash (l10n_hu_edi_connection.py:422-423)', () => {
    expect(calculatePasswordHash('that')).toBe(
      '10A47406FF35A59C42FBF94624F25F2DD4C265BCD4072D81ECBD39A9C3B5B82CAD7A0ABBDA36102E203C84DFD329E23CEE61B67AFBE3CEBB4CB0153786219FEF',
    );
  });

  test('_calculate_invoice_hash (l10n_hu_edi_connection.py:425-426)', () => {
    // Odoo hashes the operation followed by the base64 invoice data.
    const operation = 'CREATE';
    const invoiceData = 'SGVsbG8=';
    expect(calculateInvoiceHash(operation + invoiceData)).toBe(
      '0E4F465B26D7559DFD413A2AE8FABFE0319FEFE81154E9226BCC5226EE90E31EC084DB2C2860F57B1B84F27E4DCECC436B0F6D8465978EA7A62CF1F449DA84E3',
    );
  });

  test('_calculate_request_signature (l10n_hu_edi_connection.py:428-438)', () => {
    const date = new Date('2024-01-25T15:28:53.987Z');
    expect(
      calculateRequestSignature('some_key', 'ODOO0123456789abcdef', date, ['ABC', 'DEF']),
    ).toBe(
      'DFD34EC250C52F3480FF0D9B697ED08F40D4D206FB2C78A828FFFF93D9E2D0E32B0BC350CDDD04694249FEEC73955B9E0FDA4651EF2C70C46EE136EC08CBC669',
    );
    expect(calculateRequestSignature('some_key', 'ODOO0123456789abcdef', date)).toBe(
      '0F089EA5DBCDCD9AF5E8D1208D22FC97C8F31523C4614BEC2FB85C6FABAC70E9555694F69A2C666180BC598F2C7BB5A317E78E4A149C07285F2DEF9FA5C9B0B2',
    );
  });

  test('decrypt_aes128 (l10n_hu_edi_connection.py:39-50)', () => {
    // Ciphertext produced independently with openssl:
    // printf 'NAV token 12345' | openssl enc -aes-128-ecb -K <hex of abcdefghijklmnop> -nosalt | base64
    const decrypted = decryptAes128(
      new TextEncoder().encode('abcdefghijklmnop'),
      new Uint8Array(Buffer.from('1TB0egsZlMRgt7HbjodySg==', 'base64')),
    );
    expect(new TextDecoder().decode(decrypted)).toBe('NAV token 12345');
  });

  test('softwareId padding (l10n_hu_edi_connection.py:411-412)', () => {
    expect(navSoftwareId('18.0.1.0.0')).toBe('BE477472701-180100');
    expect(navSoftwareId('saas~18.0.1.0.0')).toBe('BE477472701-180100');
    expect(navSoftwareId('1')).toBe('BE477472701-100000');
  });
});
