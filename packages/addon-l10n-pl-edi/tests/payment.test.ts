import { describe, expect, test } from 'bun:test';

import {
  advanceInvoiceLinks,
  bankAccountDetails,
  buildPaymentBlock,
  correctionReference,
  paymentMethodCode,
  paymentTermStartEvent,
} from '@odoo/addon-l10n-pl-edi';

// fa3_template.xml:234-335, checked against test_l10n_pl_edi.py:281-560.

describe('payment helpers', () => {
  test('FormaPlatnosci: cash is 1, bank and others are 6', () => {
    expect(paymentMethodCode('cash')).toBe('1');
    expect(paymentMethodCode('bank')).toBe('6');
    expect(paymentMethodCode('credit')).toBe('6');
  });

  test('ZdarzeniePoczatkowe follows the delay type', () => {
    expect(paymentTermStartEvent('days_after')).toBe('Data wystawienia faktury');
    expect(paymentTermStartEvent('days_after_end_of_month')).toBe('Koniec miesiąca');
    expect(paymentTermStartEvent('days_after_end_of_next_month')).toBe(
      'Koniec następnego miesiąca',
    );
    expect(paymentTermStartEvent('anything')).toBe('Data wystawienia faktury');
  });

  test('the bank account is emitted only for 10 to 34 characters', () => {
    expect(
      bankAccountDetails({
        accountNumber: '12 3456 7890 0000 0000 1234 5678',
        bankName: 'Test Bank PL',
        currencyName: 'PLN',
      }),
    ).toEqual({
      NrRB: '12345678900000000012345678',
      NazwaBanku: 'Test Bank PL',
      OpisRachunku: 'PLN',
    });
    expect(
      bankAccountDetails({ accountNumber: '19881841', bankName: null, currencyName: 'PLN' }),
    ).toBeNull();
    expect(
      bankAccountDetails({ accountNumber: '1234567890', bankName: null, currencyName: 'PLN' }),
    ).not.toBeNull();
    expect(
      bankAccountDetails({ accountNumber: '1'.repeat(35), bankName: null, currencyName: 'PLN' }),
    ).toBeNull();
    expect(bankAccountDetails(null)).toBeNull();
  });
});

describe('the Platnosc block (fa3_template.xml:285-335)', () => {
  const payment = { amount: 400, date: '2026-01-23', journalType: 'cash' };

  test('a single payment on a paid invoice marks it paid', () => {
    expect(
      buildPaymentBlock({
        paymentState: 'paid',
        payments: [payment],
        invoiceDateDue: '2026-02-01',
        termLine: null,
        bank: null,
      }),
    ).toEqual({ Zaplacono: '1', DataZaplaty: '2026-01-23' });
  });

  test('several payments on a partial invoice list them with marker 1', () => {
    const block = buildPaymentBlock({
      paymentState: 'partial',
      payments: [payment, { amount: 300, date: '2026-01-24', journalType: 'bank' }],
      invoiceDateDue: '2026-02-01',
      termLine: null,
      bank: null,
    });
    expect(block.ZnacznikZaplatyCzesciowej).toBe('1');
    expect(block.ZaplataCzesciowa).toEqual([
      {
        KwotaZaplatyCzesciowej: '400.00',
        DataZaplatyCzesciowej: '2026-01-23',
        FormaPlatnosci: '1',
      },
      {
        KwotaZaplatyCzesciowej: '300.00',
        DataZaplatyCzesciowej: '2026-01-24',
        FormaPlatnosci: '6',
      },
    ]);
    expect(block.TerminPlatnosci).toEqual({ Termin: '2026-02-01' });
  });

  test('several payments on a paid invoice use marker 2 and no term', () => {
    const block = buildPaymentBlock({
      paymentState: 'paid',
      payments: [payment, { amount: 600, date: '2026-01-24', journalType: 'bank' }],
      invoiceDateDue: '2026-02-01',
      termLine: null,
      bank: null,
    });
    expect(block.ZnacznikZaplatyCzesciowej).toBe('2');
    expect(block.ZaplataCzesciowa).toHaveLength(2);
    expect(block.TerminPlatnosci).toBeUndefined();
    expect(block.Zaplacono).toBeUndefined();
  });

  test('the payment term description comes from the first positive term line', () => {
    const block = buildPaymentBlock({
      paymentState: 'partial',
      payments: [],
      invoiceDateDue: '2026-03-05',
      termLine: { nbDays: 45, delayType: 'days_after_end_of_month' },
      bank: null,
    });
    expect(block.TerminPlatnosci).toEqual({
      Termin: '2026-03-05',
      TerminOpis: {
        Ilosc: 45,
        Jednostka: 'Dni',
        ZdarzeniePoczatkowe: 'Koniec miesiąca',
      },
    });
  });

  test('a paid invoice emits no term even when one is due', () => {
    const block = buildPaymentBlock({
      paymentState: 'paid',
      payments: [payment],
      invoiceDateDue: '2026-02-01',
      termLine: { nbDays: 10, delayType: 'days_after' },
      bank: null,
    });
    expect(block.TerminPlatnosci).toBeUndefined();
  });

  test('the bank account joins the block when valid', () => {
    const block = buildPaymentBlock({
      paymentState: 'not_paid',
      payments: [],
      invoiceDateDue: '2026-02-01',
      termLine: null,
      bank: {
        accountNumber: '12 3456 7890 0000 0000 1234 5678',
        bankName: 'Test Bank PL',
        currencyName: 'PLN',
      },
    });
    expect(block.RachunekBankowy).toEqual({
      NrRB: '12345678900000000012345678',
      NazwaBanku: 'Test Bank PL',
      OpisRachunku: 'PLN',
    });
  });
});

describe('correction and advance references', () => {
  test('a correction with a KSeF number references it, else NrKSeFN', () => {
    expect(correctionReference('KSEF-1')).toEqual({ NrKSeF: '1', NrKSeFFaKorygowanej: 'KSEF-1' });
    expect(correctionReference(null)).toEqual({ NrKSeFN: '1' });
  });

  test('advance invoice links keep the order', () => {
    expect(advanceInvoiceLinks(['ZAL/1', 'ZAL/2'])).toEqual([
      { NrKSeFZN: '1', NrFaZaliczkowej: 'ZAL/1' },
      { NrKSeFZN: '1', NrFaZaliczkowej: 'ZAL/2' },
    ]);
    expect(advanceInvoiceLinks([])).toEqual([]);
  });
});
