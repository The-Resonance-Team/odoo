// The invoice line fragment of the NAV 3.0 invoice template of Odoo 20
// l10n_hu_edi (odoo-old/addons/l10n_hu_edi/data/template_invoice.xml,
// nav_online_invoice_xml_3_0_line) fed by the values of
// models/account_move.py:822-1022.

import { floatRepr } from '@odoo/pkg-tax';

import { formatBool, pythonFloatStr } from './format';
import type { HuInvoiceLineValues, HuXmlLine } from './invoice-xml-types';
import { vatRateElements } from './invoice-xml-nodes';
import { compact, xmlElement, xmlText, type XmlElement } from './xml-builder';

function productCodesElement(line: HuXmlLine): XmlElement | null {
  if (!line.productCodeType && !line.productDefaultCode) return null;
  return xmlElement(
    'productCodes',
    compact([
      line.productCodeType
        ? xmlElement(
            'productCode',
            compact([
              xmlText('productCodeCategory', line.productCodeType),
              xmlText('productCodeValue', line.productCode),
            ]),
          )
        : null,
      line.productDefaultCode
        ? xmlElement(
            'productCode',
            compact([
              xmlText('productCodeCategory', 'OWN'),
              xmlText('productCodeOwnValue', line.productDefaultCode),
            ]),
          )
        : null,
    ]),
  );
}

export function lineElement(values: HuInvoiceLineValues): XmlElement {
  const line = values.line;
  const expression = values.lineExpressionIndicator;
  return xmlElement(
    'line',
    compact([
      xmlText('lineNumber', values.lineNumber),
      values.lineNumberReference
        ? xmlElement(
            'lineModificationReference',
            compact([
              xmlText('lineNumberReference', values.lineNumberReference),
              xmlText('lineOperation', 'CREATE'),
            ]),
          )
        : null,
      values.advanceIndicator
        ? xmlElement(
            'advanceData',
            compact([
              xmlText('advanceIndicator', 'true'),
              values.advanceOriginalInvoice
                ? xmlElement(
                    'advancePaymentData',
                    compact([
                      xmlText('advanceOriginalInvoice', values.advanceOriginalInvoice),
                      xmlText('advancePaymentDate', values.advancePaymentDate),
                      xmlText('advanceExchangeRate', floatRepr(values.advanceExchangeRate ?? 0, 6)),
                    ]),
                  )
                : null,
            ]),
          )
        : null,
      productCodesElement(line),
      xmlText('lineExpressionIndicator', formatBool(expression)),
      xmlText('lineNatureIndicator', values.lineNatureIndicator),
      xmlText('lineDescription', values.lineDescription),
      expression ? xmlText('quantity', pythonFloatStr(values.quantity ?? 0)) : null,
      expression ? xmlText('unitOfMeasure', line.uomEdiCode || 'OWN') : null,
      expression && !line.uomEdiCode ? xmlText('unitOfMeasureOwn', line.uomName) : null,
      expression ? xmlText('unitPrice', floatRepr(values.unitPrice ?? 0, 6)) : null,
      expression ? xmlText('unitPriceHUF', floatRepr(values.unitPriceHUF ?? 0, 6)) : null,
      line.discount
        ? xmlElement(
            'lineDiscountData',
            compact([
              xmlText('discountValue', floatRepr(values.discountValue ?? 0, 2)),
              xmlText('discountRate', floatRepr(values.discountRate ?? 0, 4)),
            ]),
          )
        : null,
      xmlElement(
        'lineAmountsNormal',
        compact([
          xmlElement(
            'lineNetAmountData',
            compact([
              xmlText('lineNetAmount', floatRepr(values.lineNetAmount ?? 0, 2)),
              xmlText('lineNetAmountHUF', floatRepr(values.lineNetAmountHUF ?? 0, 2)),
            ]),
          ),
          xmlElement('lineVatRate', vatRateElements(values.vatTax, values.vatPercentage ?? 0)),
          values.lineVatData
            ? xmlElement(
                'lineVatData',
                compact([
                  xmlText('lineVatAmount', floatRepr(values.lineVatAmount ?? 0, 2)),
                  xmlText('lineVatAmountHUF', floatRepr(values.lineVatAmountHUF ?? 0, 2)),
                ]),
              )
            : null,
          xmlElement(
            'lineGrossAmountData',
            compact([
              xmlText('lineGrossAmountNormal', floatRepr(values.lineGrossAmountNormal ?? 0, 2)),
              xmlText(
                'lineGrossAmountNormalHUF',
                floatRepr(values.lineGrossAmountNormalHUF ?? 0, 2),
              ),
            ]),
          ),
        ]),
      ),
    ]),
  );
}
