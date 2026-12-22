import { describe, expect, test } from 'bun:test';
import {
  lroeDataHeader,
  lroeOperation,
  lroePostUrl,
  lroeXmlValues,
  purchaseDocumentValues,
} from '@odoo/addon-l10n-es-edi-tbai';

describe('lroeDataHeader (l10n_es_edi_tbai_document.py:283-300)', () => {
  test('a sale of a company', () => {
    expect(
      lroeDataHeader({
        companyVat: 'ESA12345674',
        companyName: 'EUS Company',
        isSale: true,
        freelancer: false,
        fiscalYear: 2025,
      }),
    ).toEqual({
      con: 'LROE',
      apa: '1.1',
      inte: { nif: 'A12345674', nrs: 'EUS Company' },
      drs: { mode: '240', ejer: '2025' },
    });
  });

  test('version and model depend on the sale/purchase and freelancer flags', () => {
    const base = {
      companyVat: '09760433S',
      companyName: 'Freelancer',
      fiscalYear: 2025,
    };
    expect(lroeDataHeader({ ...base, isSale: false, freelancer: true })).toMatchObject({
      apa: '2.1',
      drs: { mode: '140', ejer: '2025' },
    });
    expect(lroeDataHeader({ ...base, isSale: true, freelancer: true })).toMatchObject({
      apa: '1.1',
      drs: { mode: '140' },
    });
    expect(lroeDataHeader({ ...base, isSale: false, freelancer: false })).toMatchObject({
      apa: '2',
      drs: { mode: '240' },
    });
    expect(lroeDataHeader({ ...base, isSale: false, freelancer: false }).inte.nif).toBe(
      '09760433S',
    );
  });
});

describe('lroePostUrl (l10n_es_edi_tbai_document.py:281)', () => {
  test('post and cancel URLs per environment', () => {
    expect(lroePostUrl({ agency: 'gipuzkoa', isTestEnv: true, isCancel: false })).toBe(
      'https://tbai-prep.egoitza.gipuzkoa.eus/WAS/HACI/HTBRecepcionFacturasWEB/rest/recepcionFacturas/alta',
    );
    expect(lroePostUrl({ agency: 'gipuzkoa', isTestEnv: true, isCancel: true })).toBe(
      'https://tbai-prep.egoitza.gipuzkoa.eus/WAS/HACI/HTBRecepcionFacturasWEB/rest/recepcionFacturas/anulacion',
    );
    expect(lroePostUrl({ agency: 'gipuzkoa', isTestEnv: false, isCancel: false })).toBe(
      'https://tbai-z.egoitza.gipuzkoa.eus/sarrerak/alta',
    );
    expect(lroePostUrl({ agency: 'bizkaia', isTestEnv: true, isCancel: false })).toBe(
      'https://pruesarrerak.bizkaia.eus/N3B4000M/aurkezpena',
    );
  });
});

describe('lroeOperation (template_LROE_bizkaia.xml:29,105)', () => {
  test('emission, cancellation and Batuz correction', () => {
    expect(lroeOperation({ isEmission: true })).toBe('A00');
    expect(lroeOperation({ isEmission: false })).toBe('AN0');
    expect(lroeOperation({ isEmission: true, isPurchase: true })).toBe('A00');
    expect(lroeOperation({ isEmission: false, isPurchase: true })).toBe('AN0');
    expect(lroeOperation({ isEmission: true, isPurchase: true, batuzCorrection: true })).toBe(
      'M00',
    );
  });
});

describe('lroeXmlValues (l10n_es_edi_tbai_document.py:302-317)', () => {
  test('the LROE payload values', () => {
    expect(
      lroeXmlValues({
        companyVat: 'ESA12345674',
        fiscalYear: 2025,
        isCancel: false,
        freelancer: false,
        epigrafe: '102100',
        tbaiB64List: ['YWJj'],
      }),
    ).toEqual({
      isEmission: true,
      senderVat: 'A12345674',
      fiscalYear: '2025',
      freelancer: false,
      epigrafe: '102100',
      tbaiB64List: ['YWJj'],
    });
    expect(
      lroeXmlValues({
        companyVat: 'ESA12345674',
        fiscalYear: 2025,
        isCancel: true,
        freelancer: true,
        epigrafe: null,
        tbaiB64List: [],
      }).isEmission,
    ).toBe(false);
  });
});

describe('purchaseDocumentValues (account_move.py:320-337)', () => {
  const invoiceDate = new Date(Date.UTC(2025, 0, 1));

  test('a regular vendor bill', () => {
    expect(
      purchaseDocumentValues({
        ref: 'INV/5234',
        isRefund: false,
        invoiceDate,
        regimeCode: '01',
        invoiceType: 'F1',
      }),
    ).toEqual({
      ref: 'INV/5234',
      isRefund: false,
      invoiceDate,
      regimeKey: ['01'],
      tipofactura: 'F1',
    });
  });

  test('a vendor credit note carries its reason and source invoices', () => {
    expect(
      purchaseDocumentValues({
        ref: 'RINV123',
        isRefund: true,
        invoiceDate,
        regimeCode: '11_vf',
        invoiceType: 'R4',
        creditNoteInvoices: [3, 4],
      }),
    ).toEqual({
      ref: 'RINV123',
      isRefund: true,
      invoiceDate,
      regimeKey: ['11'],
      tipofactura: 'R4',
      refundReason: 'R4',
      creditNoteInvoices: [3, 4],
    });
  });

  test('a missing regime code defaults to 01', () => {
    expect(
      purchaseDocumentValues({
        ref: null,
        isRefund: false,
        invoiceDate: null,
        regimeCode: null,
        invoiceType: null,
      }).regimeKey,
    ).toEqual(['01']);
  });
});
