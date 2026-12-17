import { describe, expect, test } from 'bun:test';

import {
  ciiEcosioSchematrons,
  getDocumentTypeCodeVals,
  getInvoicingPeriod,
  getScheduledDeliveryTime,
  needUblCiiXml,
  needsUblPostprocessing,
  shouldAttachUblXmlStandalone,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_ubl_cii/models/.

describe('document helpers', () => {
  test('no document type code by default (account_edi_common.py:270-271)', () => {
    expect(getDocumentTypeCodeVals()).toEqual({ attrs: {}, value: null });
  });

  test('CII delivery and period dates (account_edi_xml_cii_facturx.py:111-119)', () => {
    expect(getScheduledDeliveryTime('2026-01-02', '2026-01-01')).toBe('2026-01-02');
    expect(getScheduledDeliveryTime(null, '2026-01-01')).toBe('2026-01-01');
    expect(getScheduledDeliveryTime(null, null)).toBeNull();
    expect(getInvoicingPeriod('2026-01-01')).toEqual(['2026-01-01']);
  });

  test('the ecosio schematrons are shared by invoices and credit notes', () => {
    expect(ciiEcosioSchematrons()).toEqual({
      invoice: 'de.xrechnung:cii:2.2.0',
      credit_note: 'de.xrechnung:cii:2.2.0',
    });
  });

  test('the move needs a UBL/CII XML only for a sale or exportable self invoice', () => {
    const base = {
      hasXmlAttachment: false,
      isSaleDocument: true,
      isExportableAsSelfInvoice: false,
      invoiceEdiFormat: 'ubl_bis3',
      ublCiiFormats: ['ubl_bis3', 'facturx'],
    };
    expect(needUblCiiXml(base)).toBe(true);
    expect(needUblCiiXml({ ...base, hasXmlAttachment: true })).toBe(false);
    expect(needUblCiiXml({ ...base, isSaleDocument: false })).toBe(false);
    expect(needUblCiiXml({ ...base, isSaleDocument: false, isExportableAsSelfInvoice: true })).toBe(
      true,
    );
    expect(needUblCiiXml({ ...base, invoiceEdiFormat: 'other' })).toBe(false);
  });

  test('a Factur-X XML embedded in the PDF is not attached twice', () => {
    expect(
      shouldAttachUblXmlStandalone({
        hasUblXml: true,
        invoiceEdiFormat: 'facturx',
        xmlEmbeddedInPdf: true,
      }),
    ).toBe(false);
    expect(
      shouldAttachUblXmlStandalone({
        hasUblXml: true,
        invoiceEdiFormat: 'ubl_bis3',
        xmlEmbeddedInPdf: true,
      }),
    ).toBe(true);
    expect(
      shouldAttachUblXmlStandalone({
        hasUblXml: false,
        invoiceEdiFormat: 'facturx',
        xmlEmbeddedInPdf: true,
      }),
    ).toBe(false);
  });

  test('UBL postprocessing skips the hybrid Factur-X/ZUGFeRD formats', () => {
    expect(needsUblPostprocessing({ hasUblCiiXmlOptions: true, ublCiiFormat: 'ubl_bis3' })).toBe(
      true,
    );
    expect(needsUblPostprocessing({ hasUblCiiXmlOptions: true, ublCiiFormat: 'facturx' })).toBe(
      false,
    );
    expect(needsUblPostprocessing({ hasUblCiiXmlOptions: true, ublCiiFormat: 'zugferd' })).toBe(
      false,
    );
    expect(needsUblPostprocessing({ hasUblCiiXmlOptions: false, ublCiiFormat: 'ubl_bis3' })).toBe(
      false,
    );
  });
});
