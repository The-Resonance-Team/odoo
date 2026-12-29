import { describe, expect, test } from 'bun:test';

import {
  calculateRedirectSignature,
  calculateWebhookSignature,
  hmacSha256Hex,
} from '@odoo/addon-payment-razorpay';

// payment_razorpay tests: common.py vectors and test_processing_flows.py.
describe('Razorpay signatures', () => {
  test('RFC 4231 case 2 HMAC-SHA256', () => {
    expect(hmacSha256Hex('Jefe', 'what do ya want for nothing?')).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    );
  });

  test('the redirect signature matches the Odoo test vector', () => {
    // common.py: redirect_payment_data_signature, key secret 'Y63AyP9eL91'.
    expect(
      calculateRedirectSignature('Y63AyP9eL91', {
        razorpay_order_id: 'order_789',
        razorpay_payment_id: 'pay_123',
      }),
    ).toBe('437b72e4e87362a39951b44487cf698410b074afdbed19ec44fffd32d2f863f3');
  });

  test('the webhook signature matches the Odoo test vector', () => {
    // json.dumps(webhook_payment_data).encode() with reference 'Test Transaction'
    // and webhook secret 'coincoin_motherducker'.
    const raw =
      '{"event": "payment.captured", "payload": {"payment": {"entity": ' +
      '{"id": "pay_123", "description": "Test Transaction", "notes": ' +
      '{"reference": "Test Transaction"}, "status": "captured", "method": "upi"}}}}';
    expect(calculateWebhookSignature('coincoin_motherducker', new TextEncoder().encode(raw))).toBe(
      '0a0407fbd48e73e1cddf1167261bc9981198265a5290181bf97b4a6ca7e5c322',
    );
  });

  test('no webhook secret means no signature', () => {
    expect(calculateWebhookSignature(null, '{}')).toBeNull();
    expect(calculateWebhookSignature('', '{}')).toBeNull();
  });
});
