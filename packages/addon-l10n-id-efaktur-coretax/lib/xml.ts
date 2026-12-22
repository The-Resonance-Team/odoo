// XML payload assembly for the Coretax e-Faktur upload file.
// Source: odoo-old/addons/l10n_id_efaktur_coretax/data/efaktur_templates.xml:4-93
// (QWeb templates efaktur_coretax_template, efaktur_coretax_invoice and
// efaktur_coretax_invoice_line) and models/efaktur_document.py:88-93
// (_generate_efaktur_invoice). The QWeb renderer and the lxml cleanup are out
// of scope; this function emits the same element tree without indentation.

import type { EfakturGoodServiceVals, EfakturInvoiceVals } from './invoice';

const XML_DECLARATION = "<?xml version='1.0' encoding='UTF-8'?>";
const ROOT_OPEN =
  '<TaxInvoiceBulk xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="TaxInvoice.xsd">';

function escapeXml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function element(tag: string, value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') return `<${tag}/>`;
  return `<${tag}>${escapeXml(value)}</${tag}>`;
}

function goodServiceElement(line: EfakturGoodServiceVals): string[] {
  return [
    '<GoodService>',
    element('Opt', line.Opt),
    element('Code', line.Code),
    element('Name', line.Name),
    element('Unit', line.Unit),
    element('Price', line.Price),
    element('Qty', line.Qty),
    element('TotalDiscount', line.TotalDiscount),
    element('TaxBase', line.TaxBase),
    element('OtherTaxBase', line.OtherTaxBase),
    element('VATRate', line.VATRate),
    element('VAT', line.VAT),
    element('STLGRate', line.STLGRate),
    element('STLG', line.STLG),
    '</GoodService>',
  ];
}

/**
 * `_generate_efaktur_invoice` (efaktur_document.py:88-93): the
 * TaxInvoiceBulk document with the company TIN and one TaxInvoice per
 * prepared invoice, each with its ListOfGoodService. Values are escaped like
 * QWeb's t-out; null renders as an empty element.
 */
export function buildEfakturXml(tin: string, invoices: readonly EfakturInvoiceVals[]): string {
  const lines: string[] = [XML_DECLARATION, ROOT_OPEN, element('TIN', tin), '<ListOfTaxInvoice>'];
  for (const invoice of invoices) {
    lines.push('<TaxInvoice>');
    lines.push(element('TaxInvoiceDate', invoice.TaxInvoiceDate));
    lines.push(element('TaxInvoiceOpt', invoice.TaxInvoiceOpt));
    lines.push(element('TrxCode', invoice.TrxCode));
    lines.push(element('AddInfo', invoice.AddInfo));
    lines.push(element('CustomDoc', invoice.CustomDoc));
    lines.push(element('CustomDocMonthYear', invoice.CustomDocMonthYear));
    lines.push(element('RefDesc', invoice.RefDesc));
    lines.push(element('FacilityStamp', invoice.FacilityStamp));
    lines.push(element('SellerIDTKU', invoice.SellerIDTKU));
    lines.push(element('BuyerTin', invoice.BuyerTin));
    lines.push(element('BuyerDocument', invoice.BuyerDocument));
    lines.push(element('BuyerCountry', invoice.BuyerCountry));
    lines.push(element('BuyerDocumentNumber', invoice.BuyerDocumentNumber));
    lines.push(element('BuyerName', invoice.BuyerName));
    lines.push(element('BuyerAdress', invoice.BuyerAdress));
    lines.push(element('BuyerEmail', invoice.BuyerEmail));
    lines.push(element('BuyerIDTKU', invoice.BuyerIDTKU));
    lines.push('<ListOfGoodService>');
    for (const line of invoice.lines) lines.push(...goodServiceElement(line));
    lines.push('</ListOfGoodService>');
    lines.push('</TaxInvoice>');
  }
  lines.push('</ListOfTaxInvoice>', '</TaxInvoiceBulk>');
  return lines.join('\n');
}
