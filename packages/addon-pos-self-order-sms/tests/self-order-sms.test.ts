import { describe, expect, test } from 'bun:test';

import {
  extendPosSelfDataFields,
  formatSelfOrderSmsReceiptWarning,
  isSelfOrderSource,
  planSelfOrderSmsReceipt,
  SELF_ORDER_SMS_SOURCES,
  SMS_RECEIPT_TEMPLATE_FIELD,
  SMS_RECEIPT_TEMPLATE_MODEL,
} from '../index';
import type { SelfOrderSmsOrder } from '../index';

// Odoo 20 source: odoo-old/addons/pos_self_order_sms/models/pos_order.py
//   action_pos_order_paid :13-21, and models/pos_preset.py:9-19.
// The single Odoo test is tests/test_self_order_sms_receipt.py
// (test_sms_receipt_sent_for_self_order). Cases below are derived from the
// source and that test.

const order = (overrides: Partial<SelfOrderSmsOrder> = {}): SelfOrderSmsOrder => ({
  id: 1n,
  name: 'Order 1001',
  source: 'mobile',
  mobile: '+1 (307) 410-6456',
  smsReceiptTemplateId: 42n,
  ...overrides,
});

describe('isSelfOrderSource / SELF_ORDER_SMS_SOURCES (pos_order.py:16)', () => {
  test('mobile and kiosk are self-order sources', () => {
    expect(SELF_ORDER_SMS_SOURCES).toEqual(['mobile', 'kiosk']);
    expect(isSelfOrderSource('mobile')).toBe(true);
    expect(isSelfOrderSource('kiosk')).toBe(true);
  });

  test('pos and unknown sources are not self-order sources', () => {
    expect(isSelfOrderSource('pos')).toBe(false);
    expect(isSelfOrderSource('website')).toBe(false);
    expect(isSelfOrderSource(null)).toBe(false);
  });
});

describe('planSelfOrderSmsReceipt (action_pos_order_paid, :14-21)', () => {
  test('a paid mobile self-order with mobile and template plans the SMS', () => {
    // Mirrors test_sms_receipt_sent_for_self_order: source mobile, mobile set,
    // preset has sms_receipt_template_id.
    expect(planSelfOrderSmsReceipt(order())).toEqual({
      orderId: 1n,
      orderName: 'Order 1001',
      mobile: '+1 (307) 410-6456',
      templateId: 42n,
    });
  });

  test('a kiosk self-order also plans the SMS', () => {
    expect(planSelfOrderSmsReceipt(order({ source: 'kiosk' }))).toEqual({
      orderId: 1n,
      orderName: 'Order 1001',
      mobile: '+1 (307) 410-6456',
      templateId: 42n,
    });
  });

  test('a regular POS order does not send an SMS', () => {
    // :16 source in ('mobile', 'kiosk')
    expect(planSelfOrderSmsReceipt(order({ source: 'pos' }))).toBeNull();
    expect(planSelfOrderSmsReceipt(order({ source: null }))).toBeNull();
  });

  test('a self-order without mobile does not send an SMS', () => {
    // :16 self.mobile
    expect(planSelfOrderSmsReceipt(order({ mobile: null }))).toBeNull();
    expect(planSelfOrderSmsReceipt(order({ mobile: '' }))).toBeNull();
  });

  test('a self-order without a preset template does not send an SMS', () => {
    // :16 self.preset_id.sms_receipt_template_id
    expect(planSelfOrderSmsReceipt(order({ smsReceiptTemplateId: null }))).toBeNull();
  });

  test('the plan keeps the order identity and the chosen values', () => {
    const plan = planSelfOrderSmsReceipt(
      order({ id: 99n, name: 'Self-001', mobile: '+32499123456', smsReceiptTemplateId: 7n }),
    );
    expect(plan).toEqual({
      orderId: 99n,
      orderName: 'Self-001',
      mobile: '+32499123456',
      templateId: 7n,
    });
  });
});

describe('formatSelfOrderSmsReceiptWarning (pos_order.py:20-21)', () => {
  test('formats the swallowed UserError warning', () => {
    // _logger.warning("Error while sending sms receipt for self order %s : %s",
    //   self.name, e.args[0])
    expect(formatSelfOrderSmsReceiptWarning('Order 1001', 'Missing SMS account')).toBe(
      'Error while sending sms receipt for self order Order 1001 : Missing SMS account',
    );
  });
});

describe('pos.preset extension (pos_preset.py:11-19)', () => {
  test('exports the template model and field name', () => {
    // domain=[('model', '=', 'pos.order')]
    expect(SMS_RECEIPT_TEMPLATE_MODEL).toBe('pos.order');
    expect(SMS_RECEIPT_TEMPLATE_FIELD).toBe('sms_receipt_template_id');
  });

  test('extendPosSelfDataFields appends the SMS template field', () => {
    // _load_pos_self_data_fields: super() + ['sms_receipt_template_id']
    expect(extendPosSelfDataFields(['name', 'id'])).toEqual([
      'name',
      'id',
      'sms_receipt_template_id',
    ]);
  });

  test('extendPosSelfDataFields does not mutate the input', () => {
    const fields = ['name'];
    const extended = extendPosSelfDataFields(fields);
    expect(fields).toEqual(['name']);
    expect(extended).toEqual(['name', 'sms_receipt_template_id']);
  });
});
