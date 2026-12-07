import { describe, expect, test } from 'bun:test';

import {
  computePaymentCommercialPartnerId,
  computePaymentCompanyId,
  computePaymentJournalId,
  computePaymentMethodLineId,
  computePaymentName,
} from '../index';
import type { PaymentJournalInput } from '../index';

// Odoo 20 source: odoo-old/addons/account/models/account_payment.py

describe('computePaymentName (_compute_name, :452-461)', () => {
  const base = {
    hasId: true,
    name: null as string | null,
    hasMove: true,
    moveName: 'PAY/2026/0001' as string | null,
    state: 'paid' as const,
  };

  test('a draft payment keeps its name', () => {
    expect(computePaymentName({ ...base, state: 'draft' })).toEqual({
      name: null,
      needsSequence: false,
    });
  });

  test('a reconciled payment takes its move name', () => {
    expect(computePaymentName({ ...base, state: 'reconciled' })).toEqual({
      name: 'PAY/2026/0001',
      needsSequence: false,
    });
  });

  test('a paid payment without a move asks for the next sequence', () => {
    expect(computePaymentName({ ...base, hasMove: false, moveName: null })).toEqual({
      name: null,
      needsSequence: true,
    });
  });

  test('an unnamed move also falls back to the sequence', () => {
    expect(computePaymentName({ ...base, moveName: null })).toEqual({
      name: null,
      needsSequence: true,
    });
  });

  test('a name that already matches the move is kept', () => {
    expect(computePaymentName({ ...base, name: 'PAY/2026/0001' })).toEqual({
      name: 'PAY/2026/0001',
      needsSequence: false,
    });
  });

  test('a stale name is replaced by the move name', () => {
    expect(computePaymentName({ ...base, name: 'PAY/2026/0000' })).toEqual({
      name: 'PAY/2026/0001',
      needsSequence: false,
    });
  });

  test('a record without an id is left alone', () => {
    expect(computePaymentName({ ...base, hasId: false })).toEqual({
      name: null,
      needsSequence: false,
    });
  });

  test('a truthy name with no move is kept', () => {
    expect(computePaymentName({ ...base, name: 'PAY/OLD', hasMove: false })).toEqual({
      name: 'PAY/OLD',
      needsSequence: false,
    });
  });
});

describe('computePaymentCommercialPartnerId (_compute_commercial_partner_id, :464-466)', () => {
  test('an empty partner gives no commercial entity', () => {
    expect(computePaymentCommercialPartnerId(null)).toBeNull();
  });

  test("the partner's commercial entity is returned", () => {
    expect(computePaymentCommercialPartnerId({ commercialPartnerId: 7n })).toBe(7n);
  });

  test('a partner without a commercial entity stays unset', () => {
    expect(computePaymentCommercialPartnerId({ commercialPartnerId: null })).toBeNull();
  });
});

describe('computePaymentJournalId (_compute_journal_id, :469-487)', () => {
  const journals = [
    { id: 5n, companyId: 1n, type: 'sale' as const },
    { id: 6n, companyId: 1n, type: 'bank' as const },
    { id: 7n, companyId: 1n, type: 'cash' as const },
    { id: 8n, companyId: 2n, type: 'bank' as const },
    { id: 9n, companyId: null, type: 'credit' as const },
  ];
  const base: PaymentJournalInput = {
    isNew: true,
    paymentType: 'inbound',
    commercialPartnerId: 3n,
    partnerDefaultJournalId: { inbound: 4n },
    companyId: 1n,
    envCompanyId: 1n,
    journalId: null,
    journalCompanyId: null,
    journals,
  };

  test("a new payment takes the partner's default journal for its type", () => {
    expect(computePaymentJournalId(base)).toBe(4n);
  });

  test('the outbound default is used for an outbound payment', () => {
    expect(
      computePaymentJournalId({
        ...base,
        paymentType: 'outbound',
        partnerDefaultJournalId: { inbound: 4n, outbound: 2n },
      }),
    ).toBe(2n);
  });

  test('a payment without a partner has no partner default', () => {
    expect(computePaymentJournalId({ ...base, commercialPartnerId: null })).toBe(6n);
  });

  test('a stored payment ignores the partner default and keeps its journal', () => {
    expect(
      computePaymentJournalId({ ...base, isNew: false, journalId: 6n, journalCompanyId: 1n }),
    ).toBe(6n);
  });

  test('a journal from another company is replaced by the first eligible one', () => {
    expect(
      computePaymentJournalId({ ...base, isNew: false, journalId: 8n, journalCompanyId: 2n }),
    ).toBe(6n);
  });

  test('the first bank, cash or credit journal of the company is the fallback', () => {
    expect(
      computePaymentJournalId({
        ...base,
        isNew: false,
        journals: [
          { id: 5n, companyId: 1n, type: 'sale' },
          { id: 7n, companyId: 1n, type: 'cash' },
        ],
      }),
    ).toBe(7n);
  });

  test('a shared journal matches the company domain', () => {
    expect(
      computePaymentJournalId({
        ...base,
        isNew: false,
        journals: [{ id: 9n, companyId: null, type: 'credit' }],
      }),
    ).toBe(9n);
  });

  test('without a company the environment company is searched', () => {
    expect(
      computePaymentJournalId({ ...base, isNew: false, companyId: null, envCompanyId: 2n }),
    ).toBe(8n);
  });

  test('no eligible journal gives no journal', () => {
    expect(computePaymentJournalId({ ...base, isNew: false, journals: [] })).toBeNull();
  });
});

describe('computePaymentCompanyId (_compute_company_id, :490-493)', () => {
  // Company 2 is a branch of company 1: parent_ids of 2 are [2, 1].
  const base = {
    companyId: 2n,
    companyParentIds: [2n, 1n],
    journalCompanyId: 1n,
    envCompanyId: 1n,
    accessibleBranchIds: [1n, 4n],
  };

  test('a journal company among the payment company parents is kept', () => {
    expect(computePaymentCompanyId(base)).toBe(2n);
  });

  test('another journal company moves the payment to its first accessible branch', () => {
    expect(computePaymentCompanyId({ ...base, journalCompanyId: 4n })).toBe(1n);
  });

  test('an unset journal company uses the environment company branches', () => {
    expect(computePaymentCompanyId({ ...base, journalCompanyId: null })).toBe(1n);
  });

  test('no accessible branch assigns no company', () => {
    expect(
      computePaymentCompanyId({ ...base, journalCompanyId: 4n, accessibleBranchIds: [] }),
    ).toBeNull();
  });

  test('an unset payment company has no parents to match', () => {
    expect(
      computePaymentCompanyId({
        ...base,
        companyId: null,
        companyParentIds: [],
        journalCompanyId: 1n,
      }),
    ).toBe(1n);
  });
});

describe('computePaymentMethodLineId (_compute_payment_method_line_id, :632-649)', () => {
  const available = [
    { id: 11n, originId: 10n },
    { id: 12n, originId: 12n },
  ];

  test("the partner's inbound default wins when available", () => {
    expect(
      computePaymentMethodLineId({
        paymentType: 'inbound',
        available,
        inboundDefaultId: 12n,
        outboundDefaultId: null,
        currentId: 11n,
      }),
    ).toBe(12n);
  });

  test("the partner's outbound default is used for an outbound payment", () => {
    expect(
      computePaymentMethodLineId({
        paymentType: 'outbound',
        available,
        inboundDefaultId: 11n,
        outboundDefaultId: 12n,
        currentId: null,
      }),
    ).toBe(12n);
  });

  test('an unavailable default falls back to the current line', () => {
    expect(
      computePaymentMethodLineId({
        paymentType: 'inbound',
        available,
        inboundDefaultId: 99n,
        outboundDefaultId: null,
        currentId: 11n,
      }),
    ).toBe(11n);
  });

  test('an unavailable current line falls back to the first available origin', () => {
    expect(
      computePaymentMethodLineId({
        paymentType: 'inbound',
        available,
        inboundDefaultId: 99n,
        outboundDefaultId: null,
        currentId: 98n,
      }),
    ).toBe(10n);
  });

  test('no available line gives no method line', () => {
    expect(
      computePaymentMethodLineId({
        paymentType: 'inbound',
        available: [],
        inboundDefaultId: 11n,
        outboundDefaultId: 12n,
        currentId: 11n,
      }),
    ).toBeNull();
  });
});
