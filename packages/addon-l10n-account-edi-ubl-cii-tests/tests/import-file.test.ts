import { describe, expect, test } from 'bun:test';

import { describeImportFile, parseXml, unwrapAttachedDocument } from '../index';
import { readFixture } from './fixture';

describe('describeImportFile', () => {
  test('a UBL invoice reads its customization id', () => {
    const descriptor = describeImportFile(parseXml(readFixture('from_odoo/bis3_out_invoice.xml')));
    expect(descriptor).toEqual({
      isAttachedDocument: false,
      isCrossIndustryInvoice: false,
      customizationId: 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0',
      ublVersionId: null,
    });
  });

  test('a Factur-X file is the CII document', () => {
    const descriptor = describeImportFile(
      parseXml(readFixture('from_odoo/facturx_out_invoice.xml')),
    );
    expect(descriptor.isCrossIndustryInvoice).toBe(true);
    expect(descriptor.isAttachedDocument).toBe(false);
  });

  test('an AttachedDocument wrapper is recognized', () => {
    const descriptor = describeImportFile(
      parseXml(readFixture('from_odoo/a_nz_out_invoice_attacheddocument_b64.xml')),
    );
    expect(descriptor.isAttachedDocument).toBe(true);
  });
});

describe('unwrapAttachedDocument', () => {
  test('decodes the base64 EmbeddedDocumentBinaryObject', () => {
    const unwrapped = unwrapAttachedDocument(
      parseXml(readFixture('from_odoo/a_nz_out_invoice_attacheddocument_b64.xml')),
    );
    expect(unwrapped.tree?.tag).toContain('}Invoice');
    expect(unwrapped.content).toContain('<Invoice');
  });

  test('reads the CDATA ExternalReference description', () => {
    const unwrapped = unwrapAttachedDocument(
      parseXml(readFixture('from_odoo/a_nz_out_invoice_attacheddocument_description.xml')),
    );
    expect(unwrapped.tree?.tag).toContain('}Invoice');
  });

  test('invalid embedded XML falls back to a null tree', () => {
    const tree =
      parseXml(`<AttachedDocument xmlns="urn:oasis:names:specification:ubl:schema:xsd:AttachedDocument-2">
      <cac:Attachment xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2">
        <cac:EmbeddedDocumentBinaryObject mimeCode="application/xml">bm90IHhtbA==</cac:EmbeddedDocumentBinaryObject>
      </cac:Attachment>
    </AttachedDocument>`);
    expect(unwrapAttachedDocument(tree)).toEqual({ content: 'not xml', tree: null });
  });

  test('no attachment yields nothing', () => {
    expect(unwrapAttachedDocument(parseXml('<a/>'))).toEqual({ content: null, tree: null });
  });
});
