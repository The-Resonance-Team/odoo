// Odoo 20 source:
// odoo-old/addons/website_sale/models/withdrawal_request.py:16-157.
import { describe, expect, test } from 'bun:test';

import {
  buildWithdrawalLogMessage,
  escapeLikeValue,
  getOrderLookupDomain,
  getWebsiteFormSignatureFields,
  getWithdrawalBlacklistedFields,
  getWithdrawalGcCutoff,
  normalizeWithdrawalFormInput,
  WITHDRAWAL_ORDER_NOT_FOUND_MESSAGE,
} from '../index';

describe('_find_order_by_ref_and_email (withdrawal_request.py:55-75)', () => {
  test('the domain matches reference and email case-insensitively on a confirmed order', () => {
    expect(
      getOrderLookupDomain({
        orderReference: 'S00042',
        email: 'jane@example.com',
        companyId: 2,
        websiteId: 1,
      }),
    ).toEqual([
      ['name', '=ilike', 'S00042'],
      ['partner_id.email', '=ilike', 'jane@example.com'],
      ['state', '=', 'sale'],
      ['company_id', '=', 2],
      ['website_id', 'in', [1, false]],
    ]);
  });

  test('LIKE wildcards are escaped', () => {
    expect(escapeLikeValue('50%_off\\now')).toBe('50\\%\\_off\\\\now');
    expect(
      getOrderLookupDomain({ orderReference: 'A_B%', email: 'x', companyId: 1, websiteId: 1 })[0],
    ).toEqual(['name', '=ilike', 'A\\_B\\%']);
  });
});

describe('website_form_input_filter (withdrawal_request.py:24-49)', () => {
  test('the order is resolved and the reference replaced by the order id', () => {
    const values = normalizeWithdrawalFormInput({
      values: { order_reference: 'S00042', email: 'jane@example.com', other: 'kept' },
      params: {},
      findOrderId: (reference, email) =>
        reference === 'S00042' && email === 'jane@example.com' ? 12 : undefined,
      fieldsGet: () => ({}),
    });
    expect(values).toEqual({
      order_id: 12,
      email: 'jane@example.com',
      other: 'kept',
      recipient_emails: undefined,
    });
    expect('order_reference' in values).toBe(false);
  });

  test('an unknown order raises the exact UserError message', () => {
    expect(() =>
      normalizeWithdrawalFormInput({
        values: { order_reference: 'S00042', email: 'jane@example.com' },
        params: {},
        findOrderId: () => undefined,
        fieldsGet: () => ({}),
      }),
    ).toThrow(WITHDRAWAL_ORDER_NOT_FOUND_MESSAGE);
  });

  test('a missing reference or email never looks the order up', () => {
    let called = false;
    expect(() =>
      normalizeWithdrawalFormInput({
        values: { order_reference: 'S00042' },
        params: {},
        findOrderId: () => {
          called = true;
          return 1;
        },
        fieldsGet: () => ({}),
      }),
    ).toThrow(WITHDRAWAL_ORDER_NOT_FOUND_MESSAGE);
    expect(called).toBe(false);
  });

  test('the log message lists labeled string fields and skips blacklisted ones', () => {
    const values = normalizeWithdrawalFormInput({
      values: { order_reference: 'S00042', email: 'jane@example.com' },
      params: {
        order_reference: 'S00042',
        email: 'jane@example.com',
        recipient_emails: 'team@example.com',
        reason: 'Broken',
        empty: '',
        count: 3,
      },
      findOrderId: () => 12,
      fieldsGet: () => ({ reason: { string: 'Reason' } }),
    });
    expect(values.recipient_emails).toBe('team@example.com');
    expect(values.log_message).toBe(
      [
        'Withdrawal Requested',
        'order_reference: S00042',
        'email: jane@example.com',
        'Reason: Broken',
      ].join('\n'),
    );
  });

  test('no params means no log message', () => {
    const values = normalizeWithdrawalFormInput({
      values: { order_reference: 'S00042', email: 'jane@example.com' },
      params: {},
      findOrderId: () => 12,
      fieldsGet: () => ({}),
    });
    expect('log_message' in values).toBe(false);
  });
});

describe('blacklist and helpers (withdrawal_request.py:77-88, 149-160)', () => {
  test('the blacklisted fields are the magic columns plus the form metadata', () => {
    expect(getWithdrawalBlacklistedFields()).toEqual([
      'id',
      'create_uid',
      'create_date',
      'write_uid',
      'write_date',
      'display_name',
      'model_name',
      'context',
      'website_form_signature',
      'recipient_emails',
    ]);
  });

  test('a log message can be just the header', () => {
    expect(buildWithdrawalLogMessage({}, {}, [])).toBe('Withdrawal Requested');
  });

  test('withdrawal requests are garbage collected after one hour', () => {
    const now = new Date('2026-12-20T12:00:00Z');
    expect(getWithdrawalGcCutoff(now).toISOString()).toBe('2026-12-20T11:00:00.000Z');
  });

  test('the recipient emails are signed for withdrawal requests only', () => {
    expect(getWebsiteFormSignatureFields('withdrawal.request', ['email'])).toEqual([
      'email',
      'recipient_emails',
    ]);
    expect(getWebsiteFormSignatureFields('res.partner', ['email'])).toEqual(['email']);
  });
});
