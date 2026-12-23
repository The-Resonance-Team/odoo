import { describe, expect, test } from 'bun:test';

import { needUblCiiXml } from '@odoo/addon-l10n-fr-pdp-pos';

// Source: odoo-old/addons/l10n_fr_pdp_pos/models/account_move.py (Odoo 20 @
// 67611077d3ee) and tests/test_pos_flow_lifecycle.py.

describe('_need_ubl_cii_xml (account_move.py:18-24)', () => {
  test('a POS move in ubl_21_fr with export errors does not need the XML', () => {
    // test_ubl_21_fr_pro_forma_with_error: an incomplete partner makes the
    // ubl_21_fr export report errors, so a regular PDF is generated.
    expect(
      needUblCiiXml({
        needsXml: true,
        posOrderIds: [11],
        ublCiiFormat: 'ubl_21_fr',
        exportInvoiceErrors: () => ['Missing company SIREN'],
      }),
    ).toBe(false);
  });

  test('without export errors the parent answer is kept', () => {
    expect(
      needUblCiiXml({
        needsXml: true,
        posOrderIds: [11],
        ublCiiFormat: 'ubl_21_fr',
        exportInvoiceErrors: () => [],
      }),
    ).toBe(true);
  });

  test('the export is not consulted outside the Odoo branch', () => {
    let calls = 0;
    const exportInvoiceErrors = () => {
      calls += 1;
      return ['error'];
    };

    // super() did not ask for XML.
    expect(
      needUblCiiXml({
        needsXml: false,
        posOrderIds: [11],
        ublCiiFormat: 'ubl_21_fr',
        exportInvoiceErrors,
      }),
    ).toBe(false);

    // No POS orders on the move.
    expect(
      needUblCiiXml({
        needsXml: true,
        posOrderIds: [],
        ublCiiFormat: 'ubl_21_fr',
        exportInvoiceErrors,
      }),
    ).toBe(true);
    expect(
      needUblCiiXml({
        needsXml: true,
        ublCiiFormat: 'ubl_21_fr',
        exportInvoiceErrors,
      }),
    ).toBe(true);

    // Another EDI format.
    expect(
      needUblCiiXml({
        needsXml: true,
        posOrderIds: [11],
        ublCiiFormat: 'ubl_21',
        exportInvoiceErrors,
      }),
    ).toBe(true);

    expect(calls).toBe(0);
  });
});
