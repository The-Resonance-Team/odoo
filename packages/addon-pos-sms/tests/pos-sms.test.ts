import { describe, expect, test } from 'bun:test';

import {
  getSmsReceiptTemplateId,
  planDisablePosSmsOnUninstall,
  planSendPosSmsReceipt,
  POS_MAIN_CONFIG_XMLID,
  POS_ORDER_MODEL,
  POS_SMS_RECEIPT_TEMPLATE,
  POS_SMS_RECEIPT_TEMPLATE_XMLID,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_sms at commit 67611077d3ee.
// - models/pos_config.py: sms_receipt_template_id on pos.config
// - models/pos_order.py: _get_sms_receipt_template, action_sent_message_on_sms
// - models/res_config_settings.py: related pos_sms_receipt_template_id
// - data/sms_data.xml + data/point_of_sale_data.xml
// - __init__.py: uninstall_hook
// Odoo test: tests/test_frontend.py is a JS tour (autofill) that only sets
// module_pos_sms and opens the UI; the Python decisions below are transcribed
// from the source.

describe('getSmsReceiptTemplateId (_get_sms_receipt_template, pos_order.py:7-10)', () => {
  test('returns the template id when SMS is enabled for the config', () => {
    expect(getSmsReceiptTemplateId({ modulePosSms: true, smsReceiptTemplateId: 42 })).toBe(42);
  });

  test('returns null when SMS is not enabled, even if a template is set', () => {
    expect(getSmsReceiptTemplateId({ modulePosSms: false, smsReceiptTemplateId: 42 })).toBeNull();
  });

  test('returns null when enabled but no template is configured (Odoo False)', () => {
    expect(getSmsReceiptTemplateId({ modulePosSms: true, smsReceiptTemplateId: null })).toBeNull();
  });
});

describe('planSendPosSmsReceipt (action_sent_message_on_sms, pos_order.py:12-28)', () => {
  const enabled = { modulePosSms: true, smsReceiptTemplateId: 7 };

  test('builds the composer context/values and the mobile write for a valid send', () => {
    expect(
      planSendPosSmsReceipt({
        orderId: 99,
        phone: '+32123456789',
        config: enabled,
      }),
    ).toEqual({
      templateId: 7,
      composerContext: { active_id: 99 },
      composerValues: {
        composition_mode: 'comment',
        numbers: '+32123456789',
        recipient_single_number_itf: '+32123456789',
        template_id: 7,
        res_model: 'pos.order',
      },
      mobileToSet: '+32123456789',
    });
  });

  test('an explicit template override wins over the config template', () => {
    const plan = planSendPosSmsReceipt({
      orderId: 1,
      phone: '555',
      templateId: 55,
      config: enabled,
    });
    expect(plan?.templateId).toBe(55);
    expect(plan?.composerValues.template_id).toBe(55);
  });

  test('an explicit template override is used even when module_pos_sms is off', () => {
    // Odoo: `receipt_template = template or self._get_sms_receipt_template()`
    const plan = planSendPosSmsReceipt({
      orderId: 1,
      phone: '555',
      templateId: 55,
      config: { modulePosSms: false, smsReceiptTemplateId: 7 },
    });
    expect(plan?.templateId).toBe(55);
  });

  test('returns null when there is no phone', () => {
    expect(planSendPosSmsReceipt({ orderId: 1, phone: null, config: enabled })).toBeNull();
    expect(planSendPosSmsReceipt({ orderId: 1, phone: undefined, config: enabled })).toBeNull();
    expect(planSendPosSmsReceipt({ orderId: 1, phone: '', config: enabled })).toBeNull();
  });

  test('returns null when no template can be resolved', () => {
    expect(
      planSendPosSmsReceipt({
        orderId: 1,
        phone: '555',
        config: { modulePosSms: false, smsReceiptTemplateId: 7 },
      }),
    ).toBeNull();
    expect(
      planSendPosSmsReceipt({
        orderId: 1,
        phone: '555',
        config: { modulePosSms: true, smsReceiptTemplateId: null },
      }),
    ).toBeNull();
  });

  test('returns null when both template and phone are missing', () => {
    expect(
      planSendPosSmsReceipt({
        orderId: 1,
        phone: '',
        config: { modulePosSms: false, smsReceiptTemplateId: null },
      }),
    ).toBeNull();
  });

  test('uses the phone string as-is for numbers, recipient and mobile', () => {
    const plan = planSendPosSmsReceipt({
      orderId: 2,
      phone: '  +32 123  ',
      config: enabled,
    });
    expect(plan?.composerValues.numbers).toBe('  +32 123  ');
    expect(plan?.composerValues.recipient_single_number_itf).toBe('  +32 123  ');
    expect(plan?.mobileToSet).toBe('  +32 123  ');
  });
});

describe('planDisablePosSmsOnUninstall (uninstall_hook, __init__.py:5-6)', () => {
  test('returns ids of configs that have module_pos_sms enabled, preserving order', () => {
    expect(
      planDisablePosSmsOnUninstall([
        { id: 1, modulePosSms: true },
        { id: 2, modulePosSms: false },
        { id: 3, modulePosSms: true },
      ]),
    ).toEqual([1, 3]);
  });

  test('returns an empty list when no config is enabled', () => {
    expect(planDisablePosSmsOnUninstall([{ id: 1, modulePosSms: false }])).toEqual([]);
    expect(planDisablePosSmsOnUninstall([])).toEqual([]);
  });
});

describe('sms template data (data/sms_data.xml, data/point_of_sale_data.xml)', () => {
  test('exports the Odoo template identity and body', () => {
    expect(POS_ORDER_MODEL).toBe('pos.order');
    expect(POS_SMS_RECEIPT_TEMPLATE_XMLID).toBe('pos_sms.sms_template_data_point_of_sale');
    expect(POS_MAIN_CONFIG_XMLID).toBe('point_of_sale.pos_config_main');
    expect(POS_SMS_RECEIPT_TEMPLATE).toEqual({
      name: 'POS: Sent Order Confirmation via Text',
      model: 'pos.order',
      body: '{{ object.company_id.name }} : Your order with reference: {{ object.pos_reference }} was processed succesfully with amount {{  object.currency_id.format(object.amount_total) }}. Use {{ object.pos_reference }}  for further reference',
    });
  });
});
