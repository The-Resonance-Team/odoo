import { describe, expect, test } from 'bun:test';

import {
  checkInvoiceAttachment,
  localName,
  parseXml,
  ublInvoiceXpaths,
  applyXpathSpecs,
  parseXpathSpecs,
  serializeXml,
} from '../index';
import { readFixture } from './fixture';

const bis3 = () => readFixture('from_odoo/bis3_out_invoice.xml');

describe('checkInvoiceAttachment', () => {
  test('a fixture equals itself', () => {
    expect(checkInvoiceAttachment({ actualXml: bis3(), expectedXml: bis3() })).toEqual({
      ok: true,
      mismatches: [],
    });
  });

  test('the Odoo xpaths patch only ignored values', () => {
    const result = checkInvoiceAttachment({
      actualXml: bis3(),
      expectedXml: bis3(),
      xpaths: ublInvoiceXpaths('INV_2017_00001.pdf'),
    });
    expect(result).toEqual({ ok: true, mismatches: [] });
  });

  test('an ignored value tolerates any actual value', () => {
    const expected = applyXpathSpecs(
      parseXml(bis3()),
      parseXpathSpecs(ublInvoiceXpaths('INV_2017_00001.pdf')),
    );
    if (!expected.ok) {
      throw new Error(expected.message);
    }
    const actual = parseXml(bis3());
    const id = actual.children.find((child) => localName(child.tag) === 'ID');
    if (id) {
      id.text = 'INV/2019/99999';
    }
    expect(
      checkInvoiceAttachment({
        actualXml: serializeXml(actual),
        expectedXml: serializeXml(expected.tree),
      }),
    ).toEqual({ ok: true, mismatches: [] });
  });

  test('a real difference is reported', () => {
    const actual = bis3().replace(
      '<cbc:TaxInclusiveAmount currencyID="USD">3164.22</cbc:TaxInclusiveAmount>',
      '<cbc:TaxInclusiveAmount currencyID="USD">3164.23</cbc:TaxInclusiveAmount>',
    );
    const result = checkInvoiceAttachment({ actualXml: actual, expectedXml: bis3() });
    expect(result.ok).toBe(false);
    expect(result.mismatches[0]?.message).toContain('Element text are different');
  });

  test('an unlocatable xpath is reported, not thrown', () => {
    const result = checkInvoiceAttachment({
      actualXml: bis3(),
      expectedXml: '<a><b/></a>',
      xpaths: `<xpath expr="./*[local-name()='missing']" position="replace"><b/></xpath>`,
    });
    expect(result.ok).toBe(false);
    expect(result.xpathError).toContain('cannot be located');
    expect(result.mismatches).toEqual([]);
  });

  test('the l10n_fr_pdp adaptation drops expected notes', () => {
    const note = (subjectCode: string | null): string =>
      `<ram:IncludedNote><ram:Content>x</ram:Content>${subjectCode ? `<ram:SubjectCode>${subjectCode}</ram:SubjectCode>` : ''}</ram:IncludedNote>`;
    const expected = `<rsm:ExchangedDocumentContext xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100">${note('PMT')}${note(null)}</rsm:ExchangedDocumentContext>`;
    const actualWithoutNotes = `<rsm:ExchangedDocumentContext xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100">${note(null)}</rsm:ExchangedDocumentContext>`;
    expect(
      checkInvoiceAttachment({
        actualXml: actualWithoutNotes,
        expectedXml: expected,
        l10nFrPdpInstalled: false,
      }).ok,
    ).toBe(true);
    expect(
      checkInvoiceAttachment({
        actualXml: actualWithoutNotes,
        expectedXml: expected,
        l10nFrPdpInstalled: true,
      }).ok,
    ).toBe(false);
  });
});
