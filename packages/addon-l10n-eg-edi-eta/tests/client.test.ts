import { describe, expect, test } from 'bun:test';

import {
  ETA_DOMAINS,
  ETA_ENDPOINTS,
  ETA_REQUEST_ERRORS,
  etaAccessTokenRequest,
  etaApiDomain,
  etaHeaders,
  etaInvoiceDomain,
  etaInvoiceUrl,
  etaProductCodesUrl,
  etaReceiptUrl,
  etaRequestTimeout,
  etaTokenDomain,
  parseEtaError,
} from '@odoo/addon-l10n-eg-edi-eta';

// Ported from odoo-old/addons/l10n_eg_edi_eta/lib/eta_client.py:10-134
// (Odoo 20 @ 67611077d3ee). The HTTP calls are out of scope.
describe('ETA domains (eta_client.py:10-91)', () => {
  test('production and pre-production domains', () => {
    expect(etaApiDomain(true)).toBe('https://api.invoicing.eta.gov.eg');
    expect(etaApiDomain(false)).toBe('https://api.preprod.invoicing.eta.gov.eg');
    expect(etaTokenDomain(true)).toBe('https://id.eta.gov.eg');
    expect(etaTokenDomain(false)).toBe('https://id.preprod.eta.gov.eg');
    expect(etaInvoiceDomain(true)).toBe('https://invoicing.eta.gov.eg');
    expect(etaInvoiceDomain(false)).toBe('https://preprod.invoicing.eta.gov.eg');
    expect(Object.keys(ETA_DOMAINS)).toHaveLength(6);
  });
});

describe('ETA URLs (eta_client.py:57-73)', () => {
  test('the codes portal URL per mode (test_11_eta_codes_portal_url)', () => {
    expect(etaProductCodesUrl(etaInvoiceDomain(true))).toBe(
      'https://invoicing.eta.gov.eg/codeusages',
    );
    expect(etaProductCodesUrl(etaInvoiceDomain(false))).toBe(
      'https://preprod.invoicing.eta.gov.eg/codeusages',
    );
  });

  test('invoice and receipt share URLs', () => {
    expect(etaInvoiceUrl('https://invoicing.eta.gov.eg', 'UUID-1', 'LONG ID')).toBe(
      'https://invoicing.eta.gov.eg/documents/UUID-1/share/LONG ID',
    );
    expect(
      etaReceiptUrl('https://invoicing.eta.gov.eg', 'UUID-1', '2022-03-15', 100.5, 'RIN-1'),
    ).toBe(
      'https://invoicing.eta.gov.eg/receipts/search/UUID-1/share/2022-03-15#Total:100.5,IssuerRIN:RIN-1',
    );
  });

  test('endpoint paths', () => {
    expect(ETA_ENDPOINTS.accessToken).toBe('/connect/token');
    expect(ETA_ENDPOINTS.submissions).toBe('/api/v1.0/documentsubmissions');
    expect(ETA_ENDPOINTS.receiptSubmissions).toBe('/api/v1/receiptsubmissions');
    expect(ETA_ENDPOINTS.invoicePdf('U')).toBe('/api/v1.0/documents/U/pdf');
    expect(ETA_ENDPOINTS.cancelInvoice('U')).toBe('/api/v1.0/documents/state/U/state');
  });
});

describe('ETA request decisions (eta_client.py:93-134)', () => {
  test('a PDF download reads for 40 seconds, everything else 20', () => {
    expect(etaRequestTimeout('/api/v1.0/documents/U/pdf')).toEqual({ connect: 20, read: 40 });
    expect(etaRequestTimeout('/api/v1.0/documentsubmissions')).toEqual({ connect: 20, read: 20 });
  });

  test('connection errors become the 000 payload', () => {
    expect(parseEtaError(ETA_REQUEST_ERRORS.connection)).toEqual({
      error: { code: '000', message: 'Failed to connect to ETA. Please try again later.' },
    });
  });
});

describe('ETA request values (account_move.py:901-925)', () => {
  test('JSON headers carry the bearer token', () => {
    expect(etaHeaders('test_access_token')).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer test_access_token',
    });
  });

  test('the access token request is a form post with client credentials', () => {
    expect(etaAccessTokenRequest('client-id', 'client-secret')).toEqual({
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: {
        grant_type: 'client_credentials',
        client_id: 'client-id',
        client_secret: 'client-secret',
      },
    });
  });
});
