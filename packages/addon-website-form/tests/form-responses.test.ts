import { describe, expect, test } from 'bun:test';
import {
  FORM_INTEGRITY_ERROR_RESPONSE,
  FORM_MODEL_NOT_FOUND_ERROR,
  INVALID_SIGNATURE_ERROR,
  formErrorFieldsResponse,
  formErrorResponse,
  formSuccessResponse,
} from '@odoo/addon-website-form';

// Source: odoo-old/addons/website/controllers/form.py:31-94.
describe('form responses', () => {
  test('keeps the Odoo error texts', () => {
    expect(FORM_MODEL_NOT_FOUND_ERROR).toBe(
      'This form cannot be submitted. Please contact the website administrator.',
    );
    expect(INVALID_SIGNATURE_ERROR).toBe('invalid website_form_signature');
    expect(formErrorResponse(FORM_MODEL_NOT_FOUND_ERROR)).toEqual({
      error: 'This form cannot be submitted. Please contact the website administrator.',
    });
  });

  test('returns error fields and success ids', () => {
    expect(formErrorFieldsResponse(['age', 'body'])).toEqual({ error_fields: ['age', 'body'] });
    expect(formSuccessResponse(7)).toEqual({ id: 7 });
    expect(formSuccessResponse(7n)).toEqual({ id: 7n });
  });

  test('returns false on an integrity error', () => {
    expect(FORM_INTEGRITY_ERROR_RESPONSE).toBe(false);
  });
});
