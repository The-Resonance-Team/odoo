import { describe, expect, test } from 'bun:test';

import { buildPkInvoicePayload, karachiTimeOfDay, pkInvoiceType } from '@odoo/addon-l10n-pk-edi';

// account_move.py:205-211, :291-332 and :295 (Odoo 20 @ 67611077d3ee),
// with the FBR sandbox fixture shapes of data/l10n_pk_edi_data.py.

describe('pkInvoiceType (account_move.py:205-211)', () => {
  test('only out invoices are typed', () => {
    expect(pkInvoiceType('out_invoice', false)).toBe('Sale Invoice');
    expect(pkInvoiceType('out_invoice', true)).toBe('Debit Note');
    expect(pkInvoiceType('out_refund', false)).toBe('');
    expect(pkInvoiceType('entry', true)).toBe('');
  });
});

describe('karachiTimeOfDay (account_move.py:295)', () => {
  test('the frozen UTC instant is five hours later in Karachi', () => {
    expect(karachiTimeOfDay(new Date('2026-06-02T04:30:00Z'))).toBe('09:30:00');
    expect(karachiTimeOfDay(new Date('2026-06-02T20:30:00Z'))).toBe('01:30:00');
  });
});

describe('buildPkInvoicePayload (account_move.py:291-332)', () => {
  const base = {
    moveType: 'out_invoice',
    invoiceDate: '2026-06-02',
    name: 'INV/2026/0001',
    amountTotal: 118,
    currencyDecimalPlaces: 2,
    companyVat: '4174942',
    sellerBusinessName: 'Jalal LLC Pakistan',
    sellerStateCode: 'PK-SD',
    sellerAddress: 'Plot 1 Block A SITE Area\nKarachi',
    buyerVat: '1234567-8',
    buyerBusinessName: 'Customer',
    buyerStateCode: 'PK-SD',
    buyerAddress: 'Street 1\nStreet 2',
    buyerFbrStatus: 'registered',
    items: [],
    testMode: false,
    utcNow: new Date('2026-06-02T04:30:00Z'),
  } as const;

  test('the envelope carries seller, buyer, clock and reference, SN001 shape', () => {
    const payload = buildPkInvoicePayload(base);
    expect(payload.invoiceType).toBe('Sale Invoice');
    expect(payload.invoiceDate).toBe('2026-06-02');
    expect(payload.invoiceTime).toBe('09:30:00');
    expect(payload.invoiceRefNo).toBe('INV/2026/0001');
    expect(payload.invoiceTotalAmount).toBe(118);
    expect(payload.sellerNTNCNIC).toBe('4174942');
    expect(payload.sellerProvince).toBe('SINDH');
    expect(payload.sellerAddress).toBe('Plot 1 Block A SITE Area Karachi');
    expect(payload.buyerNTNCNIC).toBe('12345678');
    expect(payload.buyerProvince).toBe('SINDH');
    expect(payload.buyerAddress).toBe('Street 1 Street 2');
    expect(payload.buyerRegistrationType).toBe('Registered');
    expect('scenarioId' in payload).toBe(false);
  });

  test('an unregistered buyer sends the FBR placeholder', () => {
    const payload = buildPkInvoicePayload({ ...base, buyerFbrStatus: 'unregistered' });
    expect(payload.buyerNTNCNIC).toBe('0000000');
    expect(payload.buyerRegistrationType).toBe('Unregistered');

    const unchecked = buildPkInvoicePayload({ ...base, buyerFbrStatus: 'not_checked' });
    expect(unchecked.buyerNTNCNIC).toBe('0000000');
    expect(unchecked.buyerRegistrationType).toBe('Not Checked');
  });

  test('a negative total is sent as its absolute value', () => {
    expect(buildPkInvoicePayload({ ...base, amountTotal: -118 }).invoiceTotalAmount).toBe(118);
  });

  test('an unset invoice date prints like Odoo str(False)', () => {
    expect(buildPkInvoicePayload({ ...base, invoiceDate: null }).invoiceDate).toBe('False');
  });

  test('scenarioId rides along only in test mode', () => {
    const testPayload = buildPkInvoicePayload({ ...base, testMode: true, scenarioId: 'SN027' });
    expect(testPayload.scenarioId).toBe('SN027');
    const unset = buildPkInvoicePayload({ ...base, testMode: true });
    expect(unset.scenarioId).toBe('');
  });

  test('a debit note against a sent origin points at the origin reference', () => {
    const payload = buildPkInvoicePayload({
      ...base,
      debitOrigin: { status: 'sent', reference: 'SN001-INV-001' },
      refundReason: 'Goods returned',
    });
    expect(payload.invoiceType).toBe('Debit Note');
    expect(payload.invoiceRefNo).toBe('SN001-INV-001');
    expect(payload.reason).toBe('Goods returned');
  });

  test('the sandbox suffixes an already-posted origin reference', () => {
    const sandbox = buildPkInvoicePayload({
      ...base,
      testMode: true,
      debitOrigin: { status: 'sent_test', reference: 'SN001-INV-001' },
      refundReason: 'Goods returned',
    });
    expect(sandbox.invoiceRefNo).toBe('SN001-INV-001*test*');
    expect(sandbox.reason).toBe('Goods returned');

    const unreferenced = buildPkInvoicePayload({
      ...base,
      testMode: true,
      debitOrigin: { status: 'sent_test', reference: false },
      refundReason: 'Goods returned',
    });
    expect(unreferenced.invoiceRefNo).toBe('');
  });

  test('an origin that was not accepted leaves the invoice unchanged', () => {
    const payload = buildPkInvoicePayload({
      ...base,
      debitOrigin: { status: 'failed', reference: 'SN001-INV-001' },
      refundReason: 'Goods returned',
    });
    expect(payload.invoiceType).toBe('Debit Note');
    expect(payload.invoiceRefNo).toBe('INV/2026/0001');
    expect('reason' in payload).toBe(false);
  });

  test('an empty refund reason is sent as an empty string', () => {
    const payload = buildPkInvoicePayload({
      ...base,
      debitOrigin: { status: 'sent', reference: 'R' },
      refundReason: false,
    });
    expect(payload.reason).toBe('');
  });
});
