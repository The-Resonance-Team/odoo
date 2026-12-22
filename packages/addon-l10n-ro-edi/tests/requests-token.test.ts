import { describe, expect, test } from 'bun:test';

import {
  addYears,
  buildAnafAuthorizationUrl,
  buildAuthorizationCodeTokenRequest,
  buildDownloadAnswerParams,
  buildEfacturaRequest,
  buildFetchStatusParams,
  buildRefreshTokenRequest,
  buildSendInvoiceParams,
  buildSynchronizeParams,
  buildXmlToPdfParams,
  classifySpvMessages,
  decodeJwtPayload,
  getCallbackUrl,
  getEfacturaJsonError,
  getEfacturaMethod,
  getEfacturaResponseError,
  getEfacturaStatusError,
  getEfacturaUrl,
  parseTokenResponse,
} from '../index';

// Odoo 20 sources: l10n_ro_edi/models/{utils,res_company}.py and
// l10n_ro_edi/controllers/main.py.

describe('E-Factura request values (utils.py:19-66)', () => {
  test('endpoint methods', () => {
    expect(getEfacturaMethod('upload')).toBe('POST');
    expect(getEfacturaMethod('uploadb2c')).toBe('POST');
    expect(getEfacturaMethod('transformare')).toBe('POST');
    expect(getEfacturaMethod('stareMesaj')).toBe('GET');
    expect(getEfacturaMethod('descarcare')).toBe('GET');
    expect(getEfacturaMethod('listaMesajeFactura')).toBe('GET');
    expect(getEfacturaMethod('unknown')).toBeNull();
  });

  test('URLs follow the test/prod environment, except the PDF conversion', () => {
    expect(getEfacturaUrl('upload', true)).toBe('https://api.anaf.ro/test/FCTEL/rest/upload');
    expect(getEfacturaUrl('stareMesaj', false)).toBe(
      'https://api.anaf.ro/prod/FCTEL/rest/stareMesaj',
    );
    expect(getEfacturaUrl('transformare', true)).toBe(
      'https://webservicesp.anaf.ro/prod/FCTEL/rest/transformare/FACT1/DA',
    );
  });

  test('a request carries its method, URL and headers', () => {
    expect(buildEfacturaRequest({ endpoint: 'upload', testEnv: true, accessToken: 'T' })).toEqual({
      url: 'https://api.anaf.ro/test/FCTEL/rest/upload',
      method: 'POST',
      headers: { 'Content-Type': 'application/xml', Authorization: 'Bearer T' },
    });
    expect(
      buildEfacturaRequest({ endpoint: 'transformare', testEnv: true, accessToken: 'T' }),
    ).toEqual({
      url: 'https://webservicesp.anaf.ro/prod/FCTEL/rest/transformare/FACT1/DA',
      method: 'POST',
      headers: { 'Content-Type': 'text/plain', Authorization: 'Bearer T' },
    });
    expect(buildEfacturaRequest({ endpoint: 'nope', testEnv: true, accessToken: 'T' })).toEqual({
      error: 'Unknown endpoint.',
    });
  });

  test('request params', () => {
    expect(buildSendInvoiceParams('out_invoice', 'RO1234567897')).toEqual({
      standard: 'UBL',
      cif: '1234567897',
    });
    expect(buildSendInvoiceParams('out_refund', 'RO1234567897')).toEqual({
      standard: 'CN',
      cif: '1234567897',
    });
    // Python str.replace removes every occurrence, not only the prefix.
    expect(buildSendInvoiceParams('out_invoice', 'RORO123')).toEqual({
      standard: 'UBL',
      cif: '123',
    });
    expect(buildFetchStatusParams('AA')).toEqual({ id_incarcare: 'AA' });
    expect(buildDownloadAnswerParams('DL')).toEqual({ id: 'DL' });
    expect(buildSynchronizeParams(7, 'RO999')).toEqual({ zile: 7, cif: '999' });
    expect(buildXmlToPdfParams()).toEqual({ standard: 'FACT1', novld: 'DA' });
  });

  test('error statuses', () => {
    expect(getEfacturaStatusError(204)).toBe(
      'You reached the limit of requests. Please try again later.',
    );
    expect(getEfacturaStatusError(401)).toBe('Access token is unauthorized.');
    expect(getEfacturaStatusError(403)).toBe('Access token is forbidden.');
    expect(getEfacturaStatusError(500)).toBe(
      'There is something wrong with the SPV. Please try again later.',
    );
    expect(getEfacturaStatusError(200)).toBeNull();
    expect(getEfacturaJsonError({ message: 'Bad XML' })).toBe('Bad XML');
    expect(getEfacturaJsonError({})).toBeNull();
    expect(getEfacturaResponseError(400, { message: 'Bad XML' })).toBe('Bad XML');
    expect(getEfacturaResponseError(401)).toBe('Access token is unauthorized.');
  });
});

describe('SPV message classification (utils.py:271-287)', () => {
  test('messages are split by type and keep their order', () => {
    const messages = [
      { tip: 'FACTURA TRIMISA', id: '1', id_solicitare: 'A' },
      { tip: 'ERORI FACTURA', id: '2', id_solicitare: 'B' },
      { tip: 'FACTURA PRIMITA', id: '3', id_solicitare: 'C' },
      { tip: 'FACTURA TRIMISA', id: '4', id_solicitare: 'D' },
      { tip: 'UNKNOWN', id: '5', id_solicitare: 'E' },
    ];
    const result = classifySpvMessages(messages);
    expect(result.sentInvoicesAcceptedMessages.map((m) => m.id)).toEqual(['1', '4']);
    expect(result.sentInvoicesRefusedMessages.map((m) => m.id)).toEqual(['2']);
    expect(result.receivedBillsMessages.map((m) => m.id)).toEqual(['3']);
  });
});

describe('ANAF OAuth token values (res_company.py:34-115, controllers/main.py)', () => {
  test('callback URL only exists for Romania', () => {
    expect(getCallbackUrl('https://odoo.test', 4, 'RO')).toBe(
      'https://odoo.test/l10n_ro_edi/callback/4',
    );
    expect(getCallbackUrl('https://odoo.test', 4, 'SA')).toBe(false);
  });

  test('authorization URL encodes the OAuth parameters in order', () => {
    expect(
      buildAnafAuthorizationUrl({
        clientId: 'client id',
        redirectUri: 'https://odoo.test/l10n_ro_edi/callback/4',
      }),
    ).toBe(
      'https://logincert.anaf.ro/anaf-oauth2/v1/authorize?response_type=code&client_id=client+id&redirect_uri=https%3A%2F%2Fodoo.test%2Fl10n_ro_edi%2Fcallback%2F4&token_content_type=jwt',
    );
  });

  test('token requests carry the Odoo values', () => {
    expect(
      buildAuthorizationCodeTokenRequest({
        clientId: 'id',
        clientSecret: 'secret',
        code: 'code',
        redirectUri: 'https://odoo.test/cb',
      }),
    ).toEqual({
      url: 'https://logincert.anaf.ro/anaf-oauth2/v1/token',
      headers: {
        accept: 'application/json',
        'user-agent': 'Odoo (http://www.odoo.com/contactus)',
      },
      data: {
        grant_type: 'authorization_code',
        client_id: 'id',
        client_secret: 'secret',
        code: 'code',
        access_key: 'code',
        redirect_uri: 'https://odoo.test/cb',
        token_content_type: 'jwt',
      },
    });
    expect(
      buildRefreshTokenRequest({ clientId: 'id', clientSecret: 'secret', refreshToken: 'refresh' }),
    ).toEqual({
      url: 'https://logincert.anaf.ro/anaf-oauth2/v1/token',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      data: {
        grant_type: 'refresh_token',
        refresh_token: 'refresh',
        client_id: 'id',
        client_secret: 'secret',
      },
    });
  });

  test('three years are added like relativedelta', () => {
    expect(addYears(new Date(Date.UTC(2024, 1, 29)), 3)).toEqual(new Date(Date.UTC(2027, 1, 28)));
    expect(addYears(new Date(Date.UTC(2025, 5, 15)), 3)).toEqual(new Date(Date.UTC(2028, 5, 15)));
  });

  test('JWT payloads are decoded from base64url UTF-8', () => {
    expect(decodeJwtPayload('header.eyJleHAiOjE3MDAwMDAwMDAsInN1YiI6IlJPIn0.sig')).toEqual({
      exp: 1700000000,
      sub: 'RO',
    });
    expect(decodeJwtPayload('header.eyJuYW1lIjoiQnVjdXJlyJl0aSJ9.sig')).toEqual({
      name: 'București',
    });
  });

  test('a token response yields the four company values', () => {
    const now = new Date(Date.UTC(2025, 5, 15));
    const plan = parseTokenResponse({
      responseJson: {
        access_token: 'x.eyJleHAiOjE3MDAwMDAwMDB9.y',
        refresh_token: 'refresh',
      },
      now,
    });
    expect(plan).toEqual({
      ok: true,
      accessToken: 'x.eyJleHAiOjE3MDAwMDAwMDB9.y',
      refreshToken: 'refresh',
      accessExpiryDate: new Date(1700000000 * 1000),
      refreshExpiryDate: new Date(Date.UTC(2028, 5, 15)),
    });
  });

  test('missing tokens and bad payloads are reported', () => {
    expect(parseTokenResponse({ responseJson: { access_token: 'x' }, now: new Date() })).toEqual({
      ok: false,
      error: 'token-not-found',
      response: { access_token: 'x' },
    });
    expect(
      parseTokenResponse({
        responseJson: { access_token: 'a.eyJzdWIiOiJ4In0.b', refresh_token: 'r' },
        now: new Date(),
      }),
    ).toEqual({ ok: false, error: 'invalid-token-payload' });
    expect(
      parseTokenResponse({
        responseJson: { access_token: 'a.not-base64!.b', refresh_token: 'r' },
        now: new Date(),
      }),
    ).toEqual({ ok: false, error: 'invalid-token-payload' });
  });
});
