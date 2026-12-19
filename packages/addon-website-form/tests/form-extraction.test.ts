import { describe, expect, test } from 'bun:test';
import { extractFormData } from '@odoo/addon-website-form';

// Source: odoo-old/addons/website/controllers/form.py:151-248.
const bytes = new Uint8Array([1, 2, 3]);

describe('extractFormData', () => {
  test('converts known fields with their input filters', () => {
    const result = extractFormData({
      modelName: 'res.partner',
      values: { name: 'Ada', age: '3', active: '0', amount: '1.5', partner_id: '4' },
      authorizedFields: {
        name: { type: 'char' },
        age: { type: 'integer' },
        active: { type: 'boolean' },
        amount: { type: 'float' },
        partner_id: { type: 'many2one' },
      },
    });
    expect(result.record).toEqual({
      name: 'Ada',
      age: 3,
      active: true,
      amount: 1.5,
      partner_id: 4,
    });
    expect(result.errorFields).toEqual([]);
    expect(result.validationError).toBeNull();
  });

  test('collects conversion errors and drops the value', () => {
    const result = extractFormData({
      modelName: 'res.partner',
      values: { name: 'Ada', age: 'not a number' },
      authorizedFields: { name: { type: 'char' }, age: { type: 'integer' } },
    });
    expect(result.record).toEqual({ name: 'Ada' });
    expect(result.errorFields).toEqual(['age']);
    expect(result.validationError).toEqual(['age']);
  });

  test('keeps missing required fields but only raises with an error field', () => {
    const onlyMissing = extractFormData({
      modelName: 'res.partner',
      values: {},
      authorizedFields: { body: { type: 'html', required: true } },
    });
    expect(onlyMissing.missingRequiredFields).toEqual(['body']);
    // Odoo's extract_data only raises when error_fields is non-empty.
    expect(onlyMissing.validationError).toBeNull();

    const withError = extractFormData({
      modelName: 'res.partner',
      values: { age: 'x' },
      authorizedFields: {
        age: { type: 'integer' },
        body: { type: 'html', required: true },
      },
    });
    expect(withError.validationError).toEqual(['age', 'body']);
  });

  test('joins custom fields and drops context and the signature', () => {
    const result = extractFormData({
      modelName: 'res.partner',
      values: {
        company: 'Acme',
        context: '{}',
        website_form_signature: 'sig',
      },
      authorizedFields: {},
    });
    expect(result.custom).toBe('company : Acme');
  });

  test('treats context and the signature as fields when authorized', () => {
    const result = extractFormData({
      modelName: 'res.partner',
      values: { context: 'c', website_form_signature: 's' },
      authorizedFields: {
        context: { type: 'char' },
        website_form_signature: { type: 'char' },
      },
    });
    expect(result.record).toEqual({ context: 'c', website_form_signature: 's' });
    expect(result.custom).toBe('');
  });

  test('adds the mail.mail sender to the custom text', () => {
    const result = extractFormData({
      modelName: 'mail.mail',
      values: { email_from: 'john@x.test', email_to: 'to@x.test' },
      authorizedFields: { email_from: { type: 'char' }, email_to: { type: 'char' } },
    });
    expect(result.record).toEqual({ email_from: 'john@x.test', email_to: 'to@x.test' });
    expect(result.custom).toBe('email : john@x.test');
  });

  test('routes file uploads to binary fields or attachments', () => {
    const result = extractFormData({
      modelName: 'res.partner',
      values: {
        file: { filename: 'a.txt', bytes },
        'image[0][0]': { filename: 'b.png', bytes },
      },
      authorizedFields: { file: { type: 'binary' }, image: { type: 'char' } },
      modelFieldNames: ['file_filename'],
    });
    expect(result.record.file).toEqual(bytes);
    expect(result.record.file_filename).toBe('a.txt');
    expect(result.attachments).toEqual([{ fieldName: 'image', filename: 'b.png', bytes }]);
  });

  test('collects properties values under the origin field', () => {
    const result = extractFormData({
      modelName: 'res.partner',
      values: { color: 'red', many: '1,2' },
      authorizedFields: {
        color: { type: 'char', _property: { field: 'props' } },
        many: { type: 'many2many', _property: { field: 'props' } },
      },
    });
    expect(result.record.props).toEqual([
      { type: 'char', value: 'red' },
      // Properties route many2many through the one2many filter (form.py:196-200).
      { type: 'many2many', value: [1, 2] },
    ]);
  });

  test('decodes &quot; in field names', () => {
    const result = extractFormData({
      modelName: 'res.partner',
      values: { 'x&quot;y': 'v' },
      authorizedFields: { 'x"y': { type: 'char' } },
    });
    expect(result.record['x"y']).toBe('v');
  });

  test('adds request metadata when enabled', () => {
    const result = extractFormData({
      modelName: 'res.partner',
      values: {},
      authorizedFields: {},
      enableMetadata: true,
      headers: { REMOTE_ADDR: '1.2.3.4' },
    });
    expect(result.meta).toBe(
      'IP : 1.2.3.4\nUSER_AGENT : None\nACCEPT_LANGUAGE : None\nREFERER : None\n',
    );
  });

  test('applies the model input filter before the required check', () => {
    const result = extractFormData({
      modelName: 'res.partner',
      values: { name: 'raw' },
      authorizedFields: { name: { type: 'char', required: true } },
      inputFilter: (record) => ({ ...record, name: 'filtered' }),
    });
    expect(result.record.name).toBe('filtered');
    expect(result.missingRequiredFields).toEqual([]);
  });
});
