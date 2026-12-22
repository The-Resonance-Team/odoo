import { describe, expect, test } from 'bun:test';

import {
  getMoveTaxData,
  getMoveBusinessProcessId,
  getMoveTypecode,
  getLineCategoryCode,
  splitMovesByTransactionType,
  normalizeTaxCode,
} from '../index';

const taxLine = (
  overrides: Partial<Parameters<typeof getMoveTaxData>[0]['lines'][number]> = {},
) => ({
  displayType: 'product',
  isDownpaymentLine: false,
  taxScopes: ['consu'],
  taxExigibilities: ['on_invoice'],
  ...overrides,
});

describe('move tax data (pdp_flow_xml_builder.py:301-327)', () => {
  test('scope is B goods, S services, M mixed', () => {
    expect(
      getMoveTaxData({ lines: [taxLine()], isDownpayment: false, paymentState: 'not_paid' }).scope,
    ).toBe('B');
    expect(
      getMoveTaxData({
        lines: [taxLine({ taxScopes: ['service'] })],
        isDownpayment: false,
        paymentState: 'not_paid',
      }).scope,
    ).toBe('S');
    expect(
      getMoveTaxData({
        lines: [taxLine(), taxLine({ taxScopes: ['service'] })],
        isDownpayment: false,
        paymentState: 'not_paid',
      }).scope,
    ).toBe('M');
  });

  test('a line mixing service and goods only counts service (elif)', () => {
    expect(
      getMoveTaxData({
        lines: [taxLine({ taxScopes: ['consu', 'service'] })],
        isDownpayment: false,
        paymentState: 'not_paid',
      }).scope,
    ).toBe('S');
  });

  test('downpayment type: 1, 2 when paid/reversed, 4 with a real line', () => {
    expect(
      getMoveTaxData({
        lines: [taxLine({ isDownpaymentLine: true })],
        isDownpayment: true,
        paymentState: 'not_paid',
      }).downPaymentType,
    ).toBe('1');
    expect(
      getMoveTaxData({
        lines: [taxLine({ isDownpaymentLine: true })],
        isDownpayment: true,
        paymentState: 'paid',
      }).downPaymentType,
    ).toBe('2');
    expect(
      getMoveTaxData({
        lines: [taxLine({ isDownpaymentLine: true })],
        isDownpayment: true,
        paymentState: 'reversed',
      }).downPaymentType,
    ).toBe('2');
    expect(
      getMoveTaxData({
        lines: [taxLine({ isDownpaymentLine: true }), taxLine()],
        isDownpayment: true,
        paymentState: 'paid',
      }).downPaymentType,
    ).toBe('4');
    // Not a downpayment: always 1.
    expect(
      getMoveTaxData({ lines: [taxLine()], isDownpayment: false, paymentState: 'paid' })
        .downPaymentType,
    ).toBe('1');
  });

  test('tax due date type 5 only for services taxed on the invoice', () => {
    expect(
      getMoveTaxData({
        lines: [taxLine({ taxScopes: ['service'] })],
        isDownpayment: false,
        paymentState: 'not_paid',
      }).taxDueDateTypeCode,
    ).toBe('5');
    expect(
      getMoveTaxData({
        lines: [taxLine({ taxScopes: ['service'], taxExigibilities: ['on_payment'] })],
        isDownpayment: false,
        paymentState: 'not_paid',
      }).taxDueDateTypeCode,
    ).toBeNull();
    expect(
      getMoveTaxData({ lines: [taxLine()], isDownpayment: false, paymentState: 'not_paid' })
        .taxDueDateTypeCode,
    ).toBeNull();
    // Non-product lines are ignored.
    expect(
      getMoveTaxData({
        lines: [taxLine({ displayType: 'note', taxScopes: ['service'] })],
        isDownpayment: false,
        paymentState: 'not_paid',
      }).taxDueDateTypeCode,
    ).toBeNull();
  });
});

describe('business process (TT-28) (pdp_flow_xml_builder.py:655-675)', () => {
  test('prefix from the scope of the product lines', () => {
    expect(
      getMoveBusinessProcessId({
        productLines: [{ taxScopes: ['consu'] }],
        isDownpayment: false,
        paymentState: 'not_paid',
      }),
    ).toBe('B1');
    expect(
      getMoveBusinessProcessId({
        productLines: [{ taxScopes: ['service'] }],
        isDownpayment: false,
        paymentState: 'not_paid',
      }),
    ).toBe('S1');
    expect(
      getMoveBusinessProcessId({
        productLines: [{ taxScopes: ['service'] }, { taxScopes: ['consu'] }],
        isDownpayment: false,
        paymentState: 'not_paid',
      }),
    ).toBe('M1');
  });

  test('suffix from the downpayment state', () => {
    expect(
      getMoveBusinessProcessId({
        productLines: [{ taxScopes: ['consu'], isDownpaymentLine: true }, { taxScopes: ['consu'] }],
        isDownpayment: true,
        paymentState: 'paid',
      }),
    ).toBe('B4');
    expect(
      getMoveBusinessProcessId({
        productLines: [{ taxScopes: ['consu'], isDownpaymentLine: true }],
        isDownpayment: true,
        paymentState: 'paid',
      }),
    ).toBe('B2');
    expect(
      getMoveBusinessProcessId({
        productLines: [{ taxScopes: ['consu'], isDownpaymentLine: true }],
        isDownpayment: true,
        paymentState: 'not_paid',
      }),
    ).toBe('B1');
    expect(
      getMoveBusinessProcessId({
        productLines: [{ taxScopes: ['consu'] }],
        isDownpayment: false,
        paymentState: 'paid',
      }),
    ).toBe('B1');
  });
});

describe('document type code (pdp_flow_xml_builder.py:677-682)', () => {
  test('invoice and credit-note codes, self-billing variants', () => {
    expect(getMoveTypecode({ moveType: 'out_invoice', isSelfBilling: false })).toBe('380');
    expect(getMoveTypecode({ moveType: 'out_refund', isSelfBilling: false })).toBe('381');
    expect(getMoveTypecode({ moveType: 'in_invoice', isSelfBilling: false })).toBe('380');
    expect(getMoveTypecode({ moveType: 'in_refund', isSelfBilling: false })).toBe('381');
    expect(getMoveTypecode({ moveType: 'out_invoice', isSelfBilling: true })).toBe('389');
    expect(getMoveTypecode({ moveType: 'out_refund', isSelfBilling: true })).toBe('261');
  });
});

describe('line category code (pdp_flow_xml_builder.py:278-290)', () => {
  test('OSS or only zero-rate taxes are TNT1, services TPS1, goods TLB1', () => {
    expect(
      getLineCategoryCode({
        taxes: [{ amount: 20, amountType: 'percent', taxScope: 'consu' }],
        amountPrecision: 2,
      }),
    ).toBe('TLB1');
    expect(
      getLineCategoryCode({
        taxes: [{ amount: 20, amountType: 'percent', taxScope: 'service' }],
        amountPrecision: 2,
      }),
    ).toBe('TPS1');
    expect(
      getLineCategoryCode({
        taxes: [{ amount: 20, amountType: 'percent', isOss: true }],
        amountPrecision: 2,
      }),
    ).toBe('TNT1');
    expect(
      getLineCategoryCode({
        taxes: [{ amount: 0, amountType: 'percent', taxScope: 'service' }],
        amountPrecision: 2,
      }),
    ).toBe('TNT1');
    // Fixed taxes are ignored by the zero-rate check.
    expect(
      getLineCategoryCode({
        taxes: [{ amount: 5, amountType: 'fixed', taxScope: 'consu' }],
        amountPrecision: 2,
      }),
    ).toBe('TNT1');
    // all() on no taxes is true.
    expect(getLineCategoryCode({ taxes: [], amountPrecision: 2 })).toBe('TNT1');
    // A non-zero service tax with a zero-rate fixed tax stays TPS1.
    expect(
      getLineCategoryCode({
        taxes: [
          { amount: 5, amountType: 'fixed', taxScope: 'consu' },
          { amount: 20, amountType: 'percent', taxScope: 'service' },
        ],
        amountPrecision: 2,
      }),
    ).toBe('TPS1');
  });

  test('flattened taxes drive the zero-rate check', () => {
    expect(
      getLineCategoryCode({
        taxes: [{ amount: 20, amountType: 'percent', taxScope: 'consu' }],
        flattenedTaxes: [{ amount: 0, amountType: 'percent' }],
        amountPrecision: 2,
      }),
    ).toBe('TNT1');
  });
});

describe('split moves by transaction type (pdp_flow_xml_builder.py:76-89)', () => {
  const moves = [
    { id: 1, transactionType: 'b2c' as const },
    { id: 2, transactionType: 'b2bi' as const },
    { id: 3, transactionType: null },
  ];

  test('purchases are all B2BI, no VAT to report on B2C purchases', () => {
    expect(splitMovesByTransactionType({ operationType: 'purchase', moves })).toEqual({
      b2c: [],
      b2bi: [1, 2, 3],
    });
  });

  test('sales split by the transaction type', () => {
    expect(splitMovesByTransactionType({ operationType: 'sale', moves })).toEqual({
      b2c: [1],
      b2bi: [2],
    });
  });
});

describe('normalize tax code (pdp_flow_xml_builder.py:643-653)', () => {
  test('invalid codes fall back to S, E gets the default exempt reason', () => {
    expect(normalizeTaxCode({ taxCode: 'S', exemptionCode: null, exemptionReason: null })).toEqual({
      taxCode: 'S',
      exemptionCode: null,
      exemptionReason: null,
    });
    expect(normalizeTaxCode({ taxCode: 'Q', exemptionCode: null, exemptionReason: null })).toEqual({
      taxCode: 'S',
      exemptionCode: null,
      exemptionReason: null,
    });
    expect(
      normalizeTaxCode({ taxCode: 'E', exemptionCode: 'VATEX-EU-132', exemptionReason: null }),
    ).toEqual({
      taxCode: 'E',
      exemptionCode: 'VATEX-EU-132',
      exemptionReason: 'Exempt from tax',
    });
    expect(
      normalizeTaxCode({ taxCode: 'E', exemptionCode: null, exemptionReason: 'Because' })
        .exemptionReason,
    ).toBe('Because');
  });
});
