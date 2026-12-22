/**
 * myDATA invoice payload values from Odoo 20
 * `l10n_gr_edi/models/account_move.py`.
 *
 * Odoo renders these dictionaries through QWeb templates
 * (`l10n_gr_edi/data/template.xml`); the templates and the ORM are not
 * ported, only the values they receive.
 */
import { TYPES_WITH_FORBIDDEN_QUANTITY } from './classification-data';
import {
  addressValues,
  invoiceHeaderValues,
  paymentDetails,
  type AddressValues,
  type InvoiceHeaderValues,
  type PaymentTermAmounts,
} from './mydata-header';
import {
  commonBaseLineDetailsValues,
  resolveLineVat,
  sumClassificationValues,
  type ClassificationValue,
} from './mydata-lines';

/** One computed base line, as `_get_rounded_base_and_tax_lines` returns it. */
export interface MydataLineInput {
  quantity: number;
  detailType?: string | null;
  /** Odoo `tax_details.raw_total_excluded`. */
  netValue: number;
  /** `tax_amount` of every `tax_details.taxes_data` entry. */
  taxAmounts: readonly number[];
  /** The first `taxes_data.tax`, when the line has taxes. */
  tax?: { amount: number; isArticle31Vat4Tax?: boolean } | null;
  taxExemptionCategory?: string | null;
  clsCategory?: string | null;
  clsType?: string | null;
  clsVat?: string | null;
}

/** One `invoiceDetails` entry of the myDATA payload. */
export interface InvoiceDetailValues {
  line_number: number;
  quantity: number | '';
  detail_type: string;
  net_value: number;
  vat_amount: number;
  vat_category: number;
  vat_exemption_category: string;
  icls: ClassificationValue[];
  ecls: ClassificationValue[];
}

/**
 * myDATA detail values of one invoice line.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:446-470`
 * (`_l10n_gr_edi_get_invoices_xml_vals`, per-line loop): quantity is omitted
 * (`''`) for the forbidden-quantity types, the VAT category comes from
 * {@link resolveLineVat}, the VAT amount sums the tax lines and the
 * classification entries come from {@link commonBaseLineDetailsValues}.
 */
export function invoiceDetailValues(input: {
  lineNo: number;
  invType: string | null | undefined;
  line: MydataLineInput;
}): InvoiceDetailValues {
  const line = input.line;
  const vat = resolveLineVat({
    hasTaxes: !!line.tax,
    invType: input.invType,
    taxAmount: line.tax?.amount,
    isArticle31Vat4Tax: line.tax?.isArticle31Vat4Tax,
    taxExemptionCategory: line.taxExemptionCategory,
  });
  const detail: InvoiceDetailValues = {
    line_number: input.lineNo,
    quantity: (TYPES_WITH_FORBIDDEN_QUANTITY as readonly string[]).includes(input.invType ?? '')
      ? ''
      : line.quantity,
    detail_type: line.detailType || '',
    net_value: line.netValue,
    vat_amount: line.taxAmounts.reduce((sum, amount) => sum + amount, 0),
    vat_category: vat.vatCategory,
    vat_exemption_category: vat.vatExemptionCategory,
    icls: [],
    ecls: [],
  };
  const cls = commonBaseLineDetailsValues({
    clsCategory: line.clsCategory,
    clsType: line.clsType,
    clsVat: line.clsVat,
    netAmount: line.netValue,
  });
  detail.icls = cls.icls;
  detail.ecls = cls.ecls;
  return detail;
}

/** The values Odoo passes to the `mydata_invoice` template, per move. */
export interface MydataInvoiceValues extends InvoiceHeaderValues, AddressValues {
  details: InvoiceDetailValues[];
  payment_details: { type: string; amount: number }[];
  summary_icls: ClassificationValue[];
  summary_ecls: ClassificationValue[];
}

/**
 * Values of one `mydata_invoice` rendering.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:444-501`
 * (`_l10n_gr_edi_get_invoices_xml_vals`): details, header, summary totals,
 * address, payment method and the summed classifications. Odoo keeps a
 * `__move__` key for its move-to-XML mapping; it is not part of the payload
 * and is not returned.
 */
export function invoiceXmlValues(input: {
  name: string;
  issueDate: string;
  invType: string | null | undefined;
  currency: string;
  correlationMark?: string | null;
  amountUntaxed: number;
  amountTax: number;
  amountTotal: number;
  company: Parameters<typeof addressValues>[0]['company'];
  partner: Parameters<typeof addressValues>[0]['partner'];
  paymentMethod?: string | null;
  paymentTerms: readonly PaymentTermAmounts[];
  lines: readonly MydataLineInput[];
}): MydataInvoiceValues {
  const details = input.lines.map((line, index) =>
    invoiceDetailValues({ lineNo: index + 1, invType: input.invType, line }),
  );
  const header = invoiceHeaderValues({
    name: input.name,
    issueDate: input.issueDate,
    invType: input.invType,
    currency: input.currency,
    correlationMark: input.correlationMark,
    amountUntaxed: input.amountUntaxed,
    amountTax: input.amountTax,
    amountTotal: input.amountTotal,
  });
  const address = addressValues({
    company: input.company,
    partner: input.partner,
    invType: input.invType,
  });
  const payment = paymentDetails({
    paymentMethod: input.paymentMethod,
    paymentTerms: input.paymentTerms,
    invType: input.invType,
  });
  const summary = sumClassificationValues(details);
  return {
    ...header,
    ...address,
    details,
    payment_details: payment,
    summary_icls: summary.summaryIcls,
    summary_ecls: summary.summaryEcls,
  };
}

/** Values of one `mydata_invoice` document, which may hold several invoices. */
export function invoicesXmlValues(invoices: readonly Parameters<typeof invoiceXmlValues>[0][]): {
  invoice_values_list: MydataInvoiceValues[];
} {
  return { invoice_values_list: invoices.map((invoice) => invoiceXmlValues(invoice)) };
}

/** The values Odoo passes to the `mydata_expense_classification` template. */
export interface MydataExpenseClassificationValues {
  mark: string | null;
  transaction_mode: string;
  details: { line_number: number; icls: ClassificationValue[]; ecls: ClassificationValue[] }[];
}

/**
 * Values of one `mydata_expense_classification` rendering.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:503-531`
 * (`_l10n_gr_edi_get_expense_classification_xml_vals`): each base line only
 * carries its classification entries; the mark is the move's myDATA mark and
 * the transaction mode is fixed empty (Odoo leaves 'reject' for later). The
 * `__move__` mapping key is not returned.
 */
export function expenseClassificationXmlValues(input: {
  mark?: string | null;
  lines: readonly MydataLineInput[];
}): MydataExpenseClassificationValues {
  return {
    mark: input.mark ?? null,
    transaction_mode: '',
    details: input.lines.map((line, index) => ({
      line_number: index + 1,
      ...commonBaseLineDetailsValues({
        clsCategory: line.clsCategory,
        clsType: line.clsType,
        clsVat: line.clsVat,
        netAmount: line.netValue,
      }),
    })),
  };
}
