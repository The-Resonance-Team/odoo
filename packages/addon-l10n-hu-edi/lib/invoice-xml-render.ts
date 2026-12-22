// Pure renderer of the NAV 3.0 invoice payload of Odoo 20 l10n_hu_edi.
// Source: odoo-old/addons/l10n_hu_edi/data/template_invoice.xml and
// odoo-old/addons/l10n_hu_edi/models/account_move.py:811-816,822-1022.
// Odoo renders this QWeb template through ir.qweb and serializes the cleaned
// node; the element order and t-out/t-if rules are reproduced here.

import { floatRepr } from '@odoo/pkg-tax';

import { formatBool } from './format';
import { lineElement } from './invoice-xml-lines';
import { simpleAddressElement, taxNumberElements, vatRateElements } from './invoice-xml-nodes';
import type { HuInvoiceValues } from './invoice-xml-types';
import { compact, serializeXml, xmlElement, xmlText, type XmlElement } from './xml-builder';

const DATA_NS = 'http://schemas.nav.gov.hu/OSA/3.0/data';
const BASE_NS = 'http://schemas.nav.gov.hu/OSA/3.0/base';
const COMMON_NS = 'http://schemas.nav.gov.hu/NTCA/1.0/common';
const XSI_NS = 'http://www.w3.org/2001/XMLSchema-instance';

function supplierInfoElement(values: HuInvoiceValues): XmlElement {
  return xmlElement(
    'supplierInfo',
    compact([
      xmlElement('supplierTaxNumber', taxNumberElements(values.supplierVatData.tax_number)),
      values.supplierVatData.group_member_tax_number
        ? xmlElement(
            'groupMemberTaxNumber',
            taxNumberElements(values.supplierVatData.group_member_tax_number),
          )
        : null,
      xmlText('supplierName', values.supplier.name),
      xmlElement('supplierAddress', [simpleAddressElement(values.supplier)]),
      xmlText('supplierBankAccountNumber', values.supplierBankAccountNumber),
      xmlText('individualExemption', formatBool(values.individualExemption)),
    ]),
  );
}

function customerInfoElement(values: HuInvoiceValues): XmlElement {
  const customer = values.customer;
  const vatData = values.customerVatData;
  return xmlElement(
    'customerInfo',
    compact([
      xmlText('customerVatStatus', values.customerVatStatus),
      customer.isCompany
        ? xmlElement(
            'customerVatData',
            compact([
              vatData?.tax_number
                ? xmlElement(
                    'customerTaxNumber',
                    compact([
                      ...taxNumberElements(vatData.tax_number),
                      vatData.group_member_tax_number
                        ? xmlElement(
                            'groupMemberTaxNumber',
                            taxNumberElements(vatData.group_member_tax_number),
                          )
                        : null,
                    ]),
                  )
                : null,
              xmlText('communityVatNumber', vatData?.community_vat_number),
              xmlText('thirdStateTaxId', vatData?.third_state_tax_id),
            ]),
          )
        : null,
      customer.isCompany ? xmlText('customerName', customer.name) : null,
      customer.isCompany ? xmlElement('customerAddress', [simpleAddressElement(customer)]) : null,
      xmlText('customerBankAccountNumber', values.customerBankAccountNumber),
    ]),
  );
}

function invoiceDetailElement(values: HuInvoiceValues): XmlElement {
  const invoice = values.invoice;
  return xmlElement(
    'invoiceDetail',
    compact([
      xmlText('invoiceCategory', 'NORMAL'),
      xmlText('invoiceDeliveryDate', invoice.deliveryDate || invoice.invoiceDate),
      xmlText('smallBusinessIndicator', formatBool(values.smallBusinessIndicator)),
      xmlText('currencyCode', invoice.currency.name),
      xmlText('exchangeRate', floatRepr(values.exchangeRate, 6)),
      invoice.paymentMode ? xmlText('paymentMethod', invoice.paymentMode) : null,
      invoice.invoiceDateDue ? xmlText('paymentDate', invoice.invoiceDateDue) : null,
      xmlText('cashAccountingIndicator', formatBool(values.cashAccountingIndicator)),
      xmlText('invoiceAppearance', 'PAPER'),
    ]),
  );
}

function invoiceHeadElement(values: HuInvoiceValues): XmlElement {
  return xmlElement('invoiceHead', [
    supplierInfoElement(values),
    customerInfoElement(values),
    invoiceDetailElement(values),
  ]);
}

function invoiceLinesElement(values: HuInvoiceValues): XmlElement {
  return xmlElement('invoiceLines', [
    xmlText('mergedItemIndicator', formatBool(values.mergedItemIndicator))!,
    ...values.linesValues.map((lineValues) => lineElement(lineValues)),
  ]);
}

function invoiceSummaryElement(values: HuInvoiceValues): XmlElement {
  const summaryByVatRates = values.taxSummary.map((taxValues) =>
    xmlElement('summaryByVatRate', [
      xmlElement('vatRate', vatRateElements(taxValues.vatTax, taxValues.vatPercentage)),
      xmlElement(
        'vatRateNetData',
        compact([
          xmlText('vatRateNetAmount', floatRepr(taxValues.vatRateNetAmount, 2)),
          xmlText('vatRateNetAmountHUF', floatRepr(taxValues.vatRateNetAmountHUF, 2)),
        ]),
      ),
      xmlElement(
        'vatRateVatData',
        compact([
          xmlText('vatRateVatAmount', floatRepr(taxValues.vatRateVatAmount, 2)),
          xmlText('vatRateVatAmountHUF', floatRepr(taxValues.vatRateVatAmountHUF, 2)),
        ]),
      ),
    ]),
  );
  return xmlElement('invoiceSummary', [
    xmlElement('summaryNormal', [
      ...summaryByVatRates,
      ...compact([
        xmlText('invoiceNetAmount', floatRepr(values.invoiceNetAmount, 2)),
        xmlText('invoiceNetAmountHUF', floatRepr(values.invoiceNetAmountHUF, 2)),
        xmlText('invoiceVatAmount', floatRepr(values.invoiceVatAmount, 2)),
        xmlText('invoiceVatAmountHUF', floatRepr(values.invoiceVatAmountHUF, 2)),
      ]),
    ]),
    xmlElement(
      'summaryGrossData',
      compact([
        xmlText('invoiceGrossAmount', floatRepr(values.invoiceGrossAmount, 2)),
        xmlText('invoiceGrossAmountHUF', floatRepr(values.invoiceGrossAmountHUF, 2)),
      ]),
    ),
  ]);
}

function invoiceElement(values: HuInvoiceValues): XmlElement {
  const baseInvoice = values.baseInvoice;
  return xmlElement(
    'invoice',
    compact([
      baseInvoice
        ? xmlElement(
            'invoiceReference',
            compact([
              xmlText('originalInvoiceNumber', baseInvoice.name),
              xmlText('modifyWithoutMaster', formatBool(values.modifyWithoutMaster)),
              xmlText('modificationIndex', values.invoice.chainIndex ?? 0),
            ]),
          )
        : null,
      invoiceHeadElement(values),
      invoiceLinesElement(values),
      invoiceSummaryElement(values),
    ]),
  );
}

/** The `InvoiceData` root of nav_online_invoice_xml_3_0. */
export function invoiceDataElement(values: HuInvoiceValues): XmlElement {
  return xmlElement(
    'InvoiceData',
    [
      xmlText('invoiceNumber', values.invoice.name)!,
      xmlText('invoiceIssueDate', values.invoiceIssueDate)!,
      xmlText('completenessIndicator', formatBool(values.completenessIndicator))!,
      xmlElement('invoiceMain', [invoiceElement(values)]),
    ],
    {
      xmlns: DATA_NS,
      'xmlns:xsi': XSI_NS,
      'xmlns:common': COMMON_NS,
      'xmlns:base': BASE_NS,
      'xsi:schemaLocation': `${DATA_NS} invoiceData.xsd`,
    },
  );
}

/**
 * _l10n_hu_edi_generate_xml (account_move.py:811-816): the rendered invoice
 * template as an XML document. The etree declaration uses single quotes; the
 * document tree is identical.
 */
export function renderHuInvoiceXml(values: HuInvoiceValues): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n${serializeXml(invoiceDataElement(values))}`;
}
