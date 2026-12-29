// Ports of Odoo 20 addons/http_routing/models/ir_http.py error helpers
// (_get_exception_code_values, _get_error_html).
import { describe, expect, test } from 'bun:test';

import {
  errorFallbackTemplateName,
  errorTemplateName,
  exceptionCodeValues,
  HTTP_ERROR_FALLBACK_CODE,
  HTTP_ERROR_TEMPLATE,
  shouldHandleFrontendError,
} from '../index';

describe('_get_exception_code_values (ir_http.py:539-567)', () => {
  test('a UserError uses its http status and message', () => {
    expect(exceptionCodeValues({ type: 'user', httpStatus: 400, message: 'Bad input' })).toEqual({
      code: 400,
      statusCode: 400,
      statusMessage: '',
      errorMessage: 'Bad input',
    });
  });

  test('an HTTP exception uses its code and description', () => {
    expect(exceptionCodeValues({ type: 'http', code: 404, description: 'Not Found' })).toEqual({
      code: 404,
      statusCode: 404,
      statusMessage: '',
      errorMessage: 'Not Found',
    });
  });

  test('anything else is a 500', () => {
    expect(exceptionCodeValues({ type: 'other' })).toEqual({
      code: 500,
      statusCode: 500,
      statusMessage: '',
    });
  });

  test('a QWeb exception with a path turns a 404 into a 500', () => {
    expect(exceptionCodeValues({ type: 'http', code: 404, qweb: { path: '/t' } })).toMatchObject({
      code: 500,
      qwebException: { path: '/t' },
    });
  });

  test('a QWeb exception without a path keeps the code', () => {
    expect(exceptionCodeValues({ type: 'http', code: 404, qweb: { path: null } })).toMatchObject({
      code: 404,
      qwebException: { path: null },
    });
    expect(exceptionCodeValues({ type: 'http', code: 404, qweb: { path: '' } })).toMatchObject({
      code: 404,
    });
  });

  test('the status text comes from the HTTP layer table', () => {
    expect(
      exceptionCodeValues({ type: 'http', code: 404 }, { 404: 'Not Found' }).statusMessage,
    ).toBe('Not Found');
    expect(exceptionCodeValues({ type: 'http', code: 418 }).statusMessage).toBe('');
  });
});

describe('_handle_error and _get_error_html (ir_http.py:575-621)', () => {
  test('only frontend HTTP exceptions get the frontend page', () => {
    expect(shouldHandleFrontendError(true, true)).toBe(true);
    expect(shouldHandleFrontendError(true, false)).toBe(false);
    expect(shouldHandleFrontendError(false, true)).toBe(false);
  });

  test('template names', () => {
    expect(errorTemplateName(404)).toBe('http_routing.404');
    expect(errorTemplateName('http_error')).toBe('http_routing.http_error');
    expect(errorFallbackTemplateName(404)).toBe('http_routing.4xx');
    expect(errorFallbackTemplateName(403)).toBe('http_routing.4xx');
    expect(errorFallbackTemplateName(500)).toBeNull();
  });

  test('fallback constants', () => {
    expect(HTTP_ERROR_TEMPLATE).toBe('http_routing.http_error');
    expect(HTTP_ERROR_FALLBACK_CODE).toBe(418);
  });
});
