import { describe, expect, test } from 'bun:test';
import {
  checkXmlSize,
  displayAttachmentsWidget,
  ediButtonLabel,
  isItEdiApplicable,
  isSimplifiedInvoice,
  MAX_FATTURAPA_XML_BYTES,
  needsXml,
  readyForXmlExport,
  simplifiedChecks,
  uploadErrorMessage,
} from '@odoo/addon-l10n-it-edi';

const exportable = {
  state: 'posted',
  companyFiscalCountryCode: 'IT',
  journalType: 'sale',
  ediState: false as const,
};

describe('FatturaPA export decisions', () => {
  test('the button says which mode sends', () => {
    // account_move.py:206-214.
    expect(ediButtonLabel('IT', false)).toBe('Send (Demo)');
    expect(ediButtonLabel('IT', 'demo')).toBe('Send (Demo)');
    expect(ediButtonLabel('IT', 'test')).toBe('Send (Test)');
    expect(ediButtonLabel('IT', 'prod')).toBe('Send');
    expect(ediButtonLabel('FR', false)).toBe('Send');
  });

  test('only posted Italian sale moves without a sent state are exportable', () => {
    // account_move.py:497-504.
    expect(readyForXmlExport(exportable)).toBe(true);
    expect(readyForXmlExport({ ...exportable, ediState: 'rejected' })).toBe(true);
    expect(readyForXmlExport({ ...exportable, ediState: 'processing' })).toBe(false);
    expect(readyForXmlExport({ ...exportable, state: 'draft' })).toBe(false);
    expect(readyForXmlExport({ ...exportable, companyFiscalCountryCode: 'FR' })).toBe(false);
    expect(readyForXmlExport({ ...exportable, journalType: 'purchase' })).toBe(false);
  });

  test('the send method is applicable except on a rejected move', () => {
    // account_move_send.py:10-17.
    expect(isItEdiApplicable(exportable)).toBe(true);
    expect(isItEdiApplicable({ ...exportable, ediState: 'rejected' })).toBe(false);
    expect(isItEdiApplicable({ ...exportable, journalType: 'purchase' })).toBe(false);
  });

  test('the XML is needed when sending without an attachment or exporting the format', () => {
    // account_move_send.py:33-38.
    expect(needsXml(exportable, { extraEdis: ['it_edi_send'] })).toBe(true);
    expect(
      needsXml({ ...exportable, hasEdiAttachment: true }, { extraEdis: ['it_edi_send'] }),
    ).toBe(false);
    expect(needsXml(exportable, { extraEdis: [], invoiceEdiFormat: 'it_edi_xml' })).toBe(true);
    expect(
      needsXml(
        { ...exportable, ediState: 'processing' },
        { extraEdis: [], invoiceEdiFormat: 'it_edi_xml' },
      ),
    ).toBe(false);
  });

  test('the attachments widget shows for the Italian sending method', () => {
    // account_move_send.py:27-29.
    expect(displayAttachmentsWidget('it_edi_xml', ['it_edi_send'], false)).toBe(true);
    expect(displayAttachmentsWidget('it_edi_xml', [], true)).toBe(true);
    expect(displayAttachmentsWidget('it_edi_xml', [], false)).toBe(false);
  });

  test('the XML size limit is 5 MB of decoded content', () => {
    // account_move.py:2437-2442.
    expect(MAX_FATTURAPA_XML_BYTES).toBe(5_000_000);
    expect(checkXmlSize(5_000_000)).toEqual({ ok: true });
    expect(checkXmlSize(5_000_001)).toEqual({
      ok: false,
      code: 'it_attachments_size',
      message: 'Attachments exceed the 5mb limit. Please resize or remove some attachments.',
    });
  });

  test('SdI upload errors are translated by code', () => {
    // account_move.py:2445-2458.
    expect(uploadErrorMessage('EI01')).toBe('Attached file is empty');
    expect(uploadErrorMessage('EI01', 'empty file')).toBe('Attached file is empty: empty file');
    expect(uploadErrorMessage('OOGE')).toBe('Error sending file from the Proxy Server to SdI');
    expect(uploadErrorMessage('OOSE')).toBe('Error signing the XML');
    expect(uploadErrorMessage('OOCE')).toBe('Proxy Server configuration error');
    expect(uploadErrorMessage('EI02')).toBe('Service momentarily unavailable');
    expect(uploadErrorMessage('EI03')).toBe('Unauthorized user');
    expect(uploadErrorMessage('XXXX')).toBe('Unknown error');
    expect(uploadErrorMessage('XXXX', 'details')).toBe('Unknown error: details');
  });

  test('simplified invoices are refused over 400 euro or as self invoices', () => {
    // account_move.py:1064-1085.
    expect(
      simplifiedChecks([{ amountTotal: 400, companyTaxSystem: 'RF01', isSelfInvoice: false }]),
    ).toEqual({});
    expect(
      simplifiedChecks([{ amountTotal: 400.01, companyTaxSystem: 'RF01', isSelfInvoice: false }]),
    ).toHaveProperty('l10n_it_edi_move_simplified_amount');
    // The forfettario regime has no amount limit.
    expect(
      simplifiedChecks([{ amountTotal: 10_000, companyTaxSystem: 'RF19', isSelfInvoice: false }]),
    ).toEqual({});
    expect(
      simplifiedChecks([{ amountTotal: 100, companyTaxSystem: 'RF01', isSelfInvoice: true }]),
    ).toHaveProperty('l10n_it_edi_move_simplified_self_invoice');
    expect(
      simplifiedChecks([
        { amountTotal: 500, companyTaxSystem: 'RF01', isSelfInvoice: false },
        { amountTotal: 100, companyTaxSystem: 'RF01', isSelfInvoice: true },
      ]),
    ).toMatchObject({
      l10n_it_edi_move_simplified_amount: { records: [0] },
      l10n_it_edi_move_simplified_self_invoice: { records: [1] },
    });
  });

  test('a simplified invoice needs only the partner address to be missing', () => {
    // account_move.py:1040-1062.
    expect(
      isSimplifiedInvoice({
        simplifiedChecksEmpty: true,
        partnerCheckKeys: ['l10n_it_edi_partner_address_missing'],
      }),
    ).toBe(true);
    expect(
      isSimplifiedInvoice({
        simplifiedChecksEmpty: false,
        partnerCheckKeys: ['l10n_it_edi_partner_address_missing'],
      }),
    ).toBe(false);
    expect(isSimplifiedInvoice({ simplifiedChecksEmpty: true, partnerCheckKeys: [] })).toBe(false);
    expect(
      isSimplifiedInvoice({
        simplifiedChecksEmpty: true,
        partnerCheckKeys: ['l10n_it_edi_partner_address_missing', 'l10n_it_edi_partner_simplified'],
      }),
    ).toBe(false);
  });
});
