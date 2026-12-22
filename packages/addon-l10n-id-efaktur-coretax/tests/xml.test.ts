import { describe, expect, test } from 'bun:test';

import {
  buildEfakturXml,
  buildInvoiceLineVals,
  buildInvoiceVals,
  type EfakturInvoiceVals,
} from '@odoo/addon-l10n-id-efaktur-coretax';

import { sampleHeader, sampleLine } from './fixtures';

function sampleInvoice(): EfakturInvoiceVals {
  return {
    ...buildInvoiceVals(sampleHeader),
    lines: [buildInvoiceLineVals(sampleLine)],
  };
}

describe('buildEfakturXml', () => {
  test('the Odoo sample.xml document', () => {
    // Expected values transcribed from
    // odoo-old/addons/l10n_id_efaktur_coretax/tests/results/sample.xml.
    expect(buildEfakturXml('1234567890123456', [sampleInvoice()])).toBe(
      [
        "<?xml version='1.0' encoding='UTF-8'?>",
        '<TaxInvoiceBulk xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="TaxInvoice.xsd">',
        '<TIN>1234567890123456</TIN>',
        '<ListOfTaxInvoice>',
        '<TaxInvoice>',
        '<TaxInvoiceDate>2019-05-01</TaxInvoiceDate>',
        '<TaxInvoiceOpt>Normal</TaxInvoiceOpt>',
        '<TrxCode>04</TrxCode>',
        '<AddInfo/>',
        '<CustomDoc/>',
        '<CustomDocMonthYear/>',
        '<RefDesc>INV/2019/00001</RefDesc>',
        '<FacilityStamp/>',
        '<SellerIDTKU>1234567890123456000000</SellerIDTKU>',
        '<BuyerTin>1234567890123457</BuyerTin>',
        '<BuyerDocument>TIN</BuyerDocument>',
        '<BuyerCountry>IDN</BuyerCountry>',
        '<BuyerDocumentNumber/>',
        '<BuyerName>partner_a</BuyerName>',
        '<BuyerAdress>Indonesia</BuyerAdress>',
        '<BuyerEmail/>',
        '<BuyerIDTKU>1234567890123457000000</BuyerIDTKU>',
        '<ListOfGoodService>',
        '<GoodService>',
        '<Opt>A</Opt>',
        '<Code>000000</Code>',
        '<Name>product_a</Name>',
        '<Unit>UM.0018</Unit>',
        '<Price>100000.00</Price>',
        '<Qty>1.0</Qty>',
        '<TotalDiscount>0.00</TotalDiscount>',
        '<TaxBase>100000.00</TaxBase>',
        '<OtherTaxBase>91666.67</OtherTaxBase>',
        '<VATRate>12</VATRate>',
        '<VAT>11000.00</VAT>',
        '<STLGRate>0.0</STLGRate>',
        '<STLG>0.00</STLG>',
        '</GoodService>',
        '</ListOfGoodService>',
        '</TaxInvoice>',
        '</ListOfTaxInvoice>',
        '</TaxInvoiceBulk>',
      ].join('\n'),
    );
  });

  test('one TaxInvoice per prepared invoice', () => {
    const xml = buildEfakturXml('1234567890123456', [
      sampleInvoice(),
      { ...sampleInvoice(), RefDesc: 'INV/2019/00002' },
    ]);
    expect(xml.split('<TaxInvoice>')).toHaveLength(3);
    expect(xml.split('<GoodService>')).toHaveLength(3);
  });

  test('values are XML-escaped and missing values are empty elements', () => {
    const xml = buildEfakturXml('T&N', [
      {
        ...sampleInvoice(),
        BuyerName: 'A & B <C>',
        BuyerCountry: null,
      },
    ]);
    expect(xml).toContain('<TIN>T&amp;N</TIN>');
    expect(xml).toContain('<BuyerName>A &amp; B &lt;C&gt;</BuyerName>');
    expect(xml).toContain('<BuyerCountry/>');
  });

  test('code 07 carries the add info and facility stamp', () => {
    const xml = buildEfakturXml('1234567890123456', [
      {
        ...buildInvoiceVals({
          ...sampleHeader,
          trxCode: '07',
          addInfo07: 'TD.00505',
          facilityInfo07: 'TD.01105',
        }),
        lines: [buildInvoiceLineVals(sampleLine)],
      },
    ]);
    expect(xml).toContain('<TrxCode>07</TrxCode>');
    expect(xml).toContain('<AddInfo>TD.00505</AddInfo>');
    expect(xml).toContain('<FacilityStamp>TD.01105</FacilityStamp>');
  });
});
