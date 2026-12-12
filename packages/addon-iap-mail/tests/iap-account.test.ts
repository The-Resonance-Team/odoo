import { describe, expect, test } from 'bun:test';

import {
  buildErrorNotification,
  buildNoCreditNotification,
  buildStatusNotification,
  buildSuccessNotification,
} from '../index';

// Odoo 20 source: odoo-old/addons/iap_mail/models/iap_account.py:15-39.
// iap_mail has no Odoo tests, so the cases derive from the source.

describe('buildStatusNotification (_send_status_notification, :23-31)', () => {
  test('without a title only message and type are sent', () => {
    expect(buildStatusNotification('Credits received', 'info')).toEqual({
      message: 'Credits received',
      type: 'info',
    });
    expect('title' in buildStatusNotification('Credits received', 'info')).toBe(false);
  });

  test('a title is added when it is not None', () => {
    expect(buildStatusNotification('Credits received', 'info', 'IAP')).toEqual({
      message: 'Credits received',
      type: 'info',
      title: 'IAP',
    });
  });

  test('an empty title is kept: Python checks "is not None", not truthiness', () => {
    expect(buildStatusNotification('Credits received', 'info', '')).toEqual({
      message: 'Credits received',
      type: 'info',
      title: '',
    });
  });

  test('an explicit null title is omitted', () => {
    expect('title' in buildStatusNotification('Credits received', 'info', null)).toBe(false);
  });
});

describe('buildSuccessNotification (_send_success_notification, :15-17)', () => {
  test('sends a success status', () => {
    expect(buildSuccessNotification('Service is up')).toEqual({
      message: 'Service is up',
      type: 'success',
    });
  });

  test('forwards the title', () => {
    expect(buildSuccessNotification('Service is up', 'IAP')).toEqual({
      message: 'Service is up',
      type: 'success',
      title: 'IAP',
    });
  });
});

describe('buildErrorNotification (_send_error_notification, :19-21)', () => {
  test('sends a danger status', () => {
    expect(buildErrorNotification('Service is down', 'IAP')).toEqual({
      message: 'Service is down',
      type: 'danger',
      title: 'IAP',
    });
  });
});

describe('buildNoCreditNotification (_send_no_credit_notification, :33-39)', () => {
  test('sends the title, the no_credit type and the credits url', () => {
    expect(buildNoCreditNotification('Not enough credits', 'https://iap.odoo.com/buy')).toEqual({
      title: 'Not enough credits',
      type: 'no_credit',
      get_credits_url: 'https://iap.odoo.com/buy',
    });
  });

  test('an empty title is kept: it is a required positional value', () => {
    expect(buildNoCreditNotification('', 'https://iap.odoo.com/buy')).toEqual({
      title: '',
      type: 'no_credit',
      get_credits_url: 'https://iap.odoo.com/buy',
    });
  });
});
