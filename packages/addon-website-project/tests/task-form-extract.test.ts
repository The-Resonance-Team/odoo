import { describe, expect, test } from 'bun:test';

import { extractTaskFormData } from '../index';

// Odoo 20 source: odoo-old/addons/website_project/controllers/main.py:48-72
// Odoo case: odoo-old/addons/website_project/tests/test_project_portal_access.py:50-72
// (test_portal_task_submission).

const PUBLIC_PARTNER_ID = 4n;

function baseInput() {
  return {
    modelName: 'project.task',
    values: { email_from: 'jean@michel.com' } as Record<string, unknown>,
    data: { record: {} as Record<string, unknown>, custom: '' },
    partner: null as { id: bigint } | null,
    isPublicUser: true,
    userPartnerId: PUBLIC_PARTNER_ID as bigint | null,
  };
}

describe('extractTaskFormData', () => {
  test('another model is returned unchanged', () => {
    const input = { ...baseInput(), modelName: 'crm.lead' };
    expect(extractTaskFormData(input)).toEqual({ record: {}, custom: '' });
  });

  test('a submission without email_from is returned unchanged', () => {
    const input = { ...baseInput(), values: {} };
    expect(extractTaskFormData(input)).toEqual({ record: {}, custom: '' });
  });

  test('a found partner becomes the task partner and its fields move to custom', () => {
    const result = extractTaskFormData({
      ...baseInput(),
      partner: { id: 7n },
      data: {
        record: {
          name: 'FIX',
          partner_name: 'Not Jean Michel',
          partner_company_name: 'foo',
          partner_phone: '6789',
          description: 'Fix this',
        },
        custom: 'email_from : jean@michel.com',
      },
    });
    expect(result.record).toEqual({
      name: 'FIX',
      email_from: 'jean@michel.com',
      partner_id: 7n,
      description: 'Fix this',
    });
    expect(result.custom).toBe(
      'email_from : jean@michel.com\npartner_name : Not Jean Michel\n' +
        'partner_company_name : foo\npartner_phone : 6789',
    );
  });

  test('the phone stays on the record for the connected partner', () => {
    const result = extractTaskFormData({
      ...baseInput(),
      isPublicUser: false,
      userPartnerId: 7n,
      partner: { id: 7n },
      data: {
        record: { partner_name: 'Jean Michel', partner_phone: '12345' },
        custom: '',
      },
    });
    expect(result.record).toEqual({
      email_from: 'jean@michel.com',
      partner_id: 7n,
      partner_phone: '12345',
    });
    expect(result.custom).toBe('\npartner_name : Jean Michel');
  });

  test('the phone moves to custom for an internal user submitting another partner', () => {
    const result = extractTaskFormData({
      ...baseInput(),
      isPublicUser: false,
      userPartnerId: 8n,
      partner: { id: 7n },
      data: { record: { partner_phone: '12345' }, custom: '' },
    });
    expect(result.record).toEqual({ email_from: 'jean@michel.com', partner_id: 7n });
    expect(result.custom).toBe('\npartner_phone : 12345');
  });

  test('falsy record values are not moved, the custom text still gets its newline', () => {
    const result = extractTaskFormData({
      ...baseInput(),
      partner: { id: 7n },
      data: { record: { partner_name: '' }, custom: 'kept' },
    });
    expect(result.record).toEqual({
      partner_name: '',
      email_from: 'jean@michel.com',
      partner_id: 7n,
    });
    expect(result.custom).toBe('kept\n');
  });

  test('without a partner the submitted values stay on the record', () => {
    const result = extractTaskFormData({
      ...baseInput(),
      values: {
        email_from: 'test@demo.com',
        partner_phone: '6789',
        partner_name: 'Test demo',
        partner_company_name: 'foo',
      },
      data: { record: { name: 'FIX' }, custom: '' },
    });
    expect(result.record).toEqual({
      name: 'FIX',
      email_from: 'test@demo.com',
      partner_id: false,
      partner_phone: '6789',
      partner_name: 'Test demo',
      partner_company_name: 'foo',
    });
    expect(result.custom).toBe('');
  });

  test('without a partner only truthy submitted values are copied', () => {
    const result = extractTaskFormData({
      ...baseInput(),
      values: { email_from: 'test@demo.com', partner_phone: '', partner_name: 'Test demo' },
    });
    expect(result.record).toEqual({
      email_from: 'test@demo.com',
      partner_id: false,
      partner_name: 'Test demo',
    });
  });

  test('the input data is not mutated', () => {
    const record = { partner_name: 'Not Jean Michel' };
    const input = {
      ...baseInput(),
      partner: { id: 7n },
      data: { record, custom: '' },
    };
    extractTaskFormData(input);
    expect(record).toEqual({ partner_name: 'Not Jean Michel' });
  });
});
