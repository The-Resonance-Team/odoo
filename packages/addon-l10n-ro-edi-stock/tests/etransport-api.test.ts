import { describe, expect, test } from 'bun:test';

import {
  buildStatusRequest,
  buildUploadRequest,
  cleanupErrors,
  cleanupSchematronError,
  getEtransportUrl,
  getStatusEndpoint,
  getUploadEndpoint,
  interpretEtransportResponse,
} from '../index';
import type { EtransportCompanyRef } from '../index';

// Odoo 20 sources: l10n_ro_edi_stock/models/etransport_api.py:8-80.

const company: EtransportCompanyRef = {
  vat: 'RO1234567897',
  testEnv: true,
  accessToken: 'some access token',
};

describe('eTransport request values (etransport_api.py:27-68)', () => {
  test('the API root depends on the test environment', () => {
    expect(getEtransportUrl('test')).toBe('https://api.anaf.ro/test/ETRANSPORT/ws/v1');
    expect(getEtransportUrl('prod')).toBe('https://api.anaf.ro/prod/ETRANSPORT/ws/v1');
  });

  test('endpoints', () => {
    expect(getStatusEndpoint('123')).toBe('stareMesaj/123');
    expect(getUploadEndpoint('RO1234567897')).toBe('upload/ETRANSP/1234567897/2');
    // Python str.replace removes every occurrence.
    expect(getUploadEndpoint('RO12RO3')).toBe('upload/ETRANSP/123/2');
  });

  test('the status request is a GET with the XML content type and bearer token', () => {
    expect(buildStatusRequest(company, '42')).toEqual({
      url: 'https://api.anaf.ro/test/ETRANSPORT/ws/v1/stareMesaj/42',
      method: 'get',
      headers: {
        'Content-Type': 'application/xml',
        Authorization: 'Bearer some access token',
      },
    });
  });

  test('the upload request is a POST of the XML body to the production URL', () => {
    expect(buildUploadRequest({ ...company, testEnv: false }, '<eTransport/>')).toEqual({
      url: 'https://api.anaf.ro/prod/ETRANSPORT/ws/v1/upload/ETRANSP/1234567897/2',
      method: 'post',
      headers: {
        'Content-Type': 'application/xml',
        Authorization: 'Bearer some access token',
      },
      data: '<eTransport/>',
    });
  });
});

describe('schematron error cleanup (etransport_api.py:16-24)', () => {
  test('a schematron error keeps its trimmed textEroare', () => {
    expect(cleanupSchematronError('id=BR-CL-123; textEroare= Some message ; location=/x')).toBe(
      'Some message',
    );
  });

  test('no textEroare gives Odoo None', () => {
    expect(cleanupSchematronError('id=BR-CL-123; other=x')).toBeUndefined();
  });

  test('a part without = raises Odoo ValueError', () => {
    expect(() => cleanupSchematronError('BR-CL-123; textEroare=x')).toThrow('ValueError');
  });

  test('only schematron errors are cleaned, others are trimmed', () => {
    expect(
      cleanupErrors([
        'id=BR-001; textEroare= Bad ; x=y',
        '  plain error  ',
        'id=BR-CL-042; other=x',
      ]),
    ).toEqual(['Bad', 'plain error', undefined]);
  });
});

describe('response interpretation (etransport_api.py:72-80)', () => {
  test('fixed status errors', () => {
    expect(interpretEtransportResponse({ statusCode: 403 })).toEqual({
      error: 'Access token is forbidden.',
    });
    expect(interpretEtransportResponse({ statusCode: 401 })).toEqual({
      error: 'Access token is unauthorized.',
    });
    expect(interpretEtransportResponse({ statusCode: 204 })).toEqual({
      error: 'You reached the limit of requests. Please try again later.',
    });
  });

  test('404 returns the ANAF message and needs one', () => {
    expect(
      interpretEtransportResponse({ statusCode: 404, json: { message: 'Document not found' } }),
    ).toEqual({ error: 'Document not found' });
    expect(() => interpretEtransportResponse({ statusCode: 404, json: {} })).toThrow('KeyError');
  });

  test('a JSON parse error is returned verbatim', () => {
    expect(
      interpretEtransportResponse({
        statusCode: 200,
        jsonError: 'Expecting value: line 1 column 1',
      }),
    ).toEqual({ error: 'Expecting value: line 1 column 1' });
  });

  test('ExecutionStatus 1 joins the cleaned ANAF errors', () => {
    expect(
      interpretEtransportResponse({
        statusCode: 200,
        json: {
          ExecutionStatus: 1,
          Errors: [
            { errorMessage: 'id=BR-001; textEroare= First error ; x=y' },
            { errorMessage: '  second error  ' },
          ],
        },
      }),
    ).toEqual({ error: 'First error\nsecond error' });
  });

  test('ExecutionStatus 0 returns the content', () => {
    const json = { ExecutionStatus: 0, UIT: 'A0002', index_incarcare: 1 };
    expect(interpretEtransportResponse({ statusCode: 200, json })).toEqual({ content: json });
  });

  test('a missing ExecutionStatus raises like Odoo KeyError', () => {
    expect(() => interpretEtransportResponse({ statusCode: 200, json: {} })).toThrow('KeyError');
  });
});
