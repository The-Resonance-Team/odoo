import { describe, expect, test } from 'bun:test';

import { pkGeneratePayload } from '@odoo/addon-l10n-pk-edi-pos';

import { config, line, order, product } from './fixtures';

// Mirrors test_generate_json_payload (tests/test_l10n_pk_edi_pos.py:117-177).
describe('_l10n_pk_edi_pos_generate_json (models/pos_order.py:282-312)', () => {
  test('maps shop, order, buyer and line fields', () => {
    const payload = pkGeneratePayload(order());
    expect(payload.POSID).toBe(900005);
    expect(payload.InvoiceType).toBe(1);
    expect(payload.PaymentMode).toBe(1);
    expect(payload.USIN).toBe('Order00005-001');
    expect(payload.InvoiceNumber).toBe('');
    expect(payload.DateTime).toBe('2026-05-01 10:20:30');
    expect(payload.Items).toHaveLength(1);
    const item = payload.Items[0]!;
    expect(item.PCTCode).toBe('11001010');
    expect(item.ItemCode).toBe('PK-001');
    expect(item.ItemName).toBe('PK Product');
    expect(item.Quantity).toBe(2);
    expect(item.TaxRate).toBe(17);
    expect(item.InvoiceType).toBe(1);
    expect(payload.TotalQuantity).toBe(2);
    expect(payload.TotalSaleValue).toBe(item.SaleValue);
    expect(payload.TotalTaxCharged).toBe(item.TaxCharged);
    // The Odoo test compares with abs(order.amount_total) and abs(order.amount_tax).
    expect(payload.TotalBillAmount).toBe(234);
    expect(payload.TotalTaxCharged).toBe(34);
    expect(payload.TotalSaleValue + payload.TotalTaxCharged).toBe(payload.TotalBillAmount);
    expect(payload.BuyerName).toBe('');
    expect(payload.BuyerNTN).toBe('');
    expect(payload.BuyerCNIC).toBe('');
  });

  test('maps a registered business by its NTN and a consumer by its CNIC', () => {
    // A buyer is either a registered business, identified by its NTN, or a
    // consumer, identified by its CNIC; holding both is rejected elsewhere.
    const business = pkGeneratePayload(
      order({
        partner: {
          name: 'PK Business',
          phone: '+92 300 1234567',
          vat: '4174942',
        },
      }),
    );
    expect(business.BuyerName).toBe('PK Business');
    expect(business.BuyerPhoneNumber).toBe('+92 300 1234567');
    expect(business.BuyerNTN).toBe('4174942');
    expect(business.BuyerCNIC).toBe('');

    // The CNIC is stored formatted by res.partner; the caller supplies that value.
    const consumer = pkGeneratePayload(
      order({
        partner: { name: 'PK Consumer', additionalIdentifiers: { PK_CN: '42101-1234567-8' } },
      }),
    );
    expect(consumer.BuyerName).toBe('PK Consumer');
    expect(consumer.BuyerNTN).toBe('');
    expect(consumer.BuyerCNIC).toBe('42101-1234567-8');
  });

  test('reports a refund positively under its own invoice type', () => {
    // The POS stores a refund line's quantity negative (the Odoo test's
    // pos.order.line qty), and the base-line preparation flips it back.
    const payload = pkGeneratePayload(
      order({
        isRefund: true,
        amountTotal: -234,
        lines: [line({ qty: -2 })],
        refundedOrder: { posReference: 'Order 00004-001', name: 'POS/0004' },
      }),
    );
    expect(payload.InvoiceType).toBe(3);
    expect(payload.RefUSIN).toBe('Order00004-001');
    const item = payload.Items[0]!;
    expect(item.InvoiceType).toBe(3);
    expect(item.Quantity).toBe(2);
    expect(item.SaleValue).toBe(200);
    expect(item.TaxCharged).toBe(34);
    expect(payload.TotalBillAmount).toBe(234);
  });

  test('leaves the service fee out of the items but in the bill and sale totals', () => {
    const feeProduct = product({
      id: 99,
      displayName: 'FBR Service Fee',
      defaultCode: 'FBR_SERVICE_FEE',
      hsCode: null,
      listPrice: 1,
    });
    const payload = pkGeneratePayload(
      order({
        config: config({ serviceFeeProductId: 99 }),
        lines: [
          line(),
          line({
            id: 2,
            product: feeProduct,
            qty: 1,
            priceUnit: 1,
            taxes: [],
            priceSubtotalIncl: 1,
          }),
        ],
      }),
    );
    // The service fee is ours, not a sold item, so the FBR never hears about it.
    expect(payload.Items).toHaveLength(1);
    expect(payload.TotalQuantity).toBe(2);
    expect(payload.TotalSaleValue).toBe(201);
    expect(payload.TotalBillAmount).toBe(235);
    expect(payload.TotalTaxCharged).toBe(34);
  });

  test('keeps the payment code mapping and mixes several methods', () => {
    const card = order({
      payments: [{ paymentMethod: { id: 2, name: 'Card', fbrPaymentCode: '2' } }],
    });
    expect(pkGeneratePayload(card).PaymentMode).toBe(2);
    const mixed = order({
      payments: [
        { paymentMethod: { id: 1, name: 'Cash', fbrPaymentCode: '1' } },
        { paymentMethod: { id: 6, name: 'Cheque', fbrPaymentCode: '6' } },
      ],
    });
    expect(pkGeneratePayload(mixed).PaymentMode).toBe(5);
  });
});
