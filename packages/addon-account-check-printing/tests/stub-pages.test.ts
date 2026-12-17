import { describe, expect, test } from 'bun:test';

import {
  buildCheckPageInfo,
  buildCheckPages,
  computeWriteoffRatio,
  isOutboundMoveType,
  isStubHeader,
  paginateStubLines,
  prepareStubLine,
  stubTypeGroup,
  type CheckPageContext,
  type StubInvoice,
  type StubLineValues,
} from '@odoo/addon-account-check-printing';

// Source: odoo-old/addons/account_check_printing/models/account_payment.py
// (Odoo 20 @ 67611077d3ee). Odoo formats with formatLang; this port returns the
// numbers, so the expectations are the numeric counterparts of the cited tests.
function invoice(overrides: Partial<StubInvoice> = {}): StubInvoice {
  return {
    name: 'BILL/001',
    ref: null,
    moveType: 'in_invoice',
    amountResidual: 100,
    amountTotal: 100,
    paymentState: 'paid',
    currencyRounding: 0.01,
    invoiceDateDue: '2016-01-01',
    ...overrides,
  };
}

function line(overrides: Partial<StubLineValues> = {}): StubLineValues {
  return {
    dueDate: '2016-01-01',
    number: 'BILL/001',
    amountTotal: 100,
    amountResidual: 100,
    amountPaid: 100,
    amountDiscount: null,
    amountWriteoff: null,
    ...overrides,
  };
}

describe('account.move helpers', () => {
  test('is_outbound includes receipts by default', () => {
    expect(isOutboundMoveType('in_invoice')).toBe(true);
    expect(isOutboundMoveType('out_refund')).toBe(true);
    expect(isOutboundMoveType('in_receipt')).toBe(true);
    expect(isOutboundMoveType('in_receipt', false)).toBe(false);
    expect(isOutboundMoveType('out_invoice')).toBe(false);
    expect(isOutboundMoveType('in_refund')).toBe(false);
  });

  test('the stub type groups (:327-331)', () => {
    expect(stubTypeGroup('in_invoice')).toBe('Bills');
    expect(stubTypeGroup('in_receipt')).toBe('Bills');
    expect(stubTypeGroup('out_refund')).toBe('Refunds');
    expect(stubTypeGroup('out_invoice')).toBeNull();
  });
});

describe('writeoff_ratio (:307)', () => {
  test('the unpaid share, or zero', () => {
    expect(computeWriteoffRatio(200, 150, false)).toBe(0.25);
    expect(computeWriteoffRatio(300, 200, false)).toBeCloseTo(1 / 3);
    expect(computeWriteoffRatio(0, 150, false)).toBe(0);
    expect(computeWriteoffRatio(200, 150, true)).toBe(0);
  });
});

describe('prepare_vals (:251-295)', () => {
  test('a plain paid bill line', () => {
    const result = prepareStubLine({
      invoice: invoice(),
      partials: [{ debitAmountCurrency: 100, creditAmountCurrency: 0 }],
      paymentAmount: 100,
      paymentCurrencyRounding: 0.01,
      writeoffRatio: 0,
    });
    expect(result.values).toEqual({
      dueDate: '2016-01-01',
      number: 'BILL/001',
      amountTotal: 100,
      amountResidual: 100,
      amountPaid: 100,
      amountDiscount: null,
      amountWriteoff: null,
    });
    expect(result.allocatedGross).toBe(100);
  });

  test('the invoice name falls back to / and joins the ref', () => {
    expect(
      prepareStubLine({
        invoice: invoice({ name: null, ref: 'REF' }),
        partials: [],
        paymentAmount: 100,
        paymentCurrencyRounding: 0.01,
        writeoffRatio: 0,
      }).values.number,
    ).toBe('/ - REF');
  });

  test('a refund is signed negative and reads credit partials', () => {
    const result = prepareStubLine({
      invoice: invoice({ moveType: 'in_refund', amountTotal: 100, amountResidual: 100 }),
      partials: [{ debitAmountCurrency: 0, creditAmountCurrency: 40 }],
      paymentAmount: 40,
      paymentCurrencyRounding: 0.01,
      writeoffRatio: 0,
    });
    expect(result.values.amountTotal).toBe(-100);
    expect(result.values.amountPaid).toBe(-40);
    expect(result.values.amountResidual).toBe(-100);
  });

  test('a zero residual prints as a dash', () => {
    expect(
      prepareStubLine({
        invoice: invoice({ amountResidual: 0.001 }),
        partials: [],
        paymentAmount: 100,
        paymentCurrencyRounding: 0.01,
        writeoffRatio: 0,
      }).values.amountResidual,
    ).toBe('-');
  });

  test('an early payment discount splits paid and discount (test_epd_stub_line_splits_payment_and_discount, test file:369-395)', () => {
    const result = prepareStubLine({
      invoice: invoice(),
      partials: [{ debitAmountCurrency: 100, creditAmountCurrency: 0 }],
      paymentAmount: 95,
      paymentCurrencyRounding: 0.01,
      writeoffRatio: 0,
      epd: { discountAmountCurrency: 95, amountCurrency: 100 },
    });
    expect(result.values.amountPaid).toBe(95);
    expect(result.values.amountDiscount).toBe(5);
    expect(result.values.amountWriteoff).toBeNull();
  });

  test('a writeoff splits paid and writeoff (test_writeoff_stub_line_splits_payment_and_writeoff, test file:397-426)', () => {
    const result = prepareStubLine({
      invoice: invoice({ amountTotal: 200, amountResidual: 200 }),
      partials: [{ debitAmountCurrency: 200, creditAmountCurrency: 0 }],
      paymentAmount: 150,
      paymentCurrencyRounding: 0.01,
      writeoffRatio: 0.25,
    });
    expect(result.values.amountPaid).toBe(150);
    expect(result.values.amountWriteoff).toBe(50);
    expect(result.values.amountDiscount).toBeNull();
  });

  test('a grouped writeoff adds up to the payment and the writeoff (test_grouped_writeoff_stub_rounding, test file:428-460)', () => {
    const ratio = 1 / 3;
    let allocatedGross = 0;
    const paid: number[] = [];
    const writeoff: number[] = [];
    for (let index = 0; index < 3; index += 1) {
      const result = prepareStubLine({
        invoice: invoice(),
        partials: [{ debitAmountCurrency: 100, creditAmountCurrency: 0 }],
        paymentAmount: 200,
        paymentCurrencyRounding: 0.01,
        writeoffRatio: ratio,
        allocatedGross,
      });
      allocatedGross = result.allocatedGross;
      paid.push(result.values.amountPaid);
      writeoff.push(result.values.amountWriteoff ?? 0);
    }
    expect(paid.reduce((a, b) => a + b, 0)).toBeCloseTo(200);
    expect(writeoff.reduce((a, b) => a + b, 0)).toBeCloseTo(100);
  });

  test('a grouped discount applies per bill (test_grouped_discount_split_per_bill, test file:462-504)', () => {
    const discounted = prepareStubLine({
      invoice: invoice({ name: 'EPD' }),
      partials: [{ debitAmountCurrency: 100, creditAmountCurrency: 0 }],
      paymentAmount: 195,
      paymentCurrencyRounding: 0.01,
      writeoffRatio: 0,
      epd: { discountAmountCurrency: 95, amountCurrency: 100 },
    });
    const plain = prepareStubLine({
      invoice: invoice({ name: 'PLAIN' }),
      partials: [{ debitAmountCurrency: 100, creditAmountCurrency: 0 }],
      paymentAmount: 195,
      paymentCurrencyRounding: 0.01,
      writeoffRatio: 0,
    });
    expect(discounted.values.amountPaid).toBe(95);
    expect(discounted.values.amountDiscount).toBe(5);
    expect(plain.values.amountPaid).toBe(100);
    expect(plain.values.amountWriteoff).toBeNull();
  });
});

describe('stub pages (:350-367)', () => {
  const lines = Array.from({ length: 10 }, (_, index) => line({ number: String(index) }));

  test('without multi-stub everything is cropped to one page (test file:82-84)', () => {
    const pages = paginateStubLines(lines, false);
    expect(pages).toHaveLength(1);
    // 8 lines plus the ellipsis slot.
    expect(pages[0]).toHaveLength(8);
    expect(paginateStubLines(lines.slice(0, 9), false)[0]).toHaveLength(9);
  });

  test('with multi-stub 10 lines split over 2 pages (test file:78-80)', () => {
    const pages = paginateStubLines(lines, true);
    expect(pages).toHaveLength(2);
    expect(pages[0]).toHaveLength(9);
    expect(pages[1]).toHaveLength(1);
  });

  test('a header at a page end moves to the next page (:358-363)', () => {
    const withHeader = [
      ...lines.slice(0, 8),
      { header: true as const, name: 'Bills' as const },
      line(),
    ];
    const pages = paginateStubLines(withHeader, true);
    expect(pages[0]).toHaveLength(8);
    expect(isStubHeader(pages[1][0])).toBe(true);
  });

  test('no lines still produce one empty page slot (:239)', () => {
    expect(paginateStubLines([], true)).toEqual([]);
  });
});

describe('_check_build_page_info (:217-234)', () => {
  function context(overrides: Partial<CheckPageContext> = {}): CheckPageContext {
    return {
      checkNumber: '00042',
      manualSequencing: true,
      date: '2017-01-01',
      partnerName: 'partner_a',
      companyName: 'company_1_data',
      currency: { name: 'USD' },
      state: 'paid',
      amount: 100,
      checkAmountInWords: 'one hundred',
      memo: 'memo',
      reconciledInvoiceCount: 10,
      multiStub: false,
      ...overrides,
    };
  }

  test('the first page carries the amount and its words', () => {
    const page = buildCheckPageInfo(0, [line()], context());
    expect(page.amount).toBe(100);
    expect(page.amountInWords).toBe('one hundred ' + '*'.repeat(188));
    expect(page.stubLines).toHaveLength(1);
  });

  test('later pages are VOID', () => {
    const page = buildCheckPageInfo(1, [line()], context());
    expect(page.amount).toBe('VOID');
    expect(page.amountInWords).toBe('VOID');
  });

  test('an overflowing stub is cropped only without multi-stub', () => {
    expect(buildCheckPageInfo(0, [line()], context()).stubCropped).toBe(true);
    expect(buildCheckPageInfo(0, [line()], context({ multiStub: true })).stubCropped).toBe(false);
    expect(
      buildCheckPageInfo(0, [line()], context({ reconciledInvoiceCount: 9 })).stubCropped,
    ).toBe(false);
  });

  test('_check_get_pages maps every stub page, or one empty page (:236-243)', () => {
    expect(buildCheckPages([], context())).toHaveLength(1);
    expect(buildCheckPages([], context())[0].stubLines).toBe(false);
    expect(buildCheckPages([[line()], [line()]], context())).toHaveLength(2);
  });
});
