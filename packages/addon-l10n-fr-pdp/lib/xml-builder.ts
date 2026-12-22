// Pure Flow 10 XML builder decisions of Odoo 20 l10n_fr_pdp: billing-framework
// data, document type codes and line category codes.
// Source: odoo-old/addons/l10n_fr_pdp/models/pdp_flow_xml_builder.py:76-89,232-327,643-683

import { floatIsZero } from '@odoo/pkg-currency/float-round';

import { VALID_TAX_CODES } from './status-codes';

export interface MoveTaxLine {
  readonly displayType: string | null;
  readonly isDownpaymentLine?: boolean;
  readonly taxScopes: readonly (string | null)[];
  readonly taxExigibilities: readonly (string | null)[];
}

export interface MoveTaxData {
  readonly scope: 'B' | 'S' | 'M';
  readonly downPaymentType: '1' | '2' | '4';
  readonly taxDueDateTypeCode: '5' | null;
}

/** _get_move_tax_data (pdp_flow_xml_builder.py:300-326). */
export function getMoveTaxData(input: {
  readonly lines: readonly MoveTaxLine[];
  readonly isDownpayment: boolean;
  readonly paymentState: string | null | undefined;
}): MoveTaxData {
  const scopes = new Set<'B' | 'S'>();
  let taxExigibilityOnInvoice = false;
  let downPaymentType: '1' | '2' | '4' =
    input.isDownpayment && (input.paymentState === 'paid' || input.paymentState === 'reversed')
      ? '2'
      : '1';
  for (const line of input.lines) {
    if (line.displayType !== 'product') {
      continue;
    }
    if (line.taxScopes.includes('service')) {
      scopes.add('S');
    } else if (line.taxScopes.includes('consu')) {
      scopes.add('B');
    }
    if (input.isDownpayment && !line.isDownpaymentLine) {
      downPaymentType = '4';
    }
    if (
      !taxExigibilityOnInvoice &&
      line.taxExigibilities.some(
        (exigibility) => exigibility == null || exigibility === 'on_invoice',
      )
    ) {
      taxExigibilityOnInvoice = true;
    }
  }
  const scope = scopes.size === 2 ? 'M' : (scopes.values().next().value ?? 'B');
  const taxDueDateTypeCode = scope === 'S' && taxExigibilityOnInvoice ? '5' : null;
  return { scope, downPaymentType, taxDueDateTypeCode };
}

/** _get_move_business_process_id (pdp_flow_xml_builder.py:655-675). */
export function getMoveBusinessProcessId(input: {
  readonly productLines: readonly {
    readonly taxScopes: readonly (string | null)[];
    readonly isDownpaymentLine?: boolean;
  }[];
  readonly isDownpayment: boolean;
  readonly paymentState: string | null | undefined;
}): string {
  const scopes = new Set<string | null>();
  for (const line of input.productLines) {
    for (const scope of line.taxScopes) {
      scopes.add(scope);
    }
  }
  let prefix: 'B' | 'S' | 'M';
  if (scopes.has('service')) {
    prefix = scopes.has('consu') ? 'M' : 'S';
  } else {
    prefix = 'B';
  }
  let suffix: '1' | '2' | '4';
  if (input.isDownpayment) {
    const hasRealLine = input.productLines.some((line) => !line.isDownpaymentLine);
    if (hasRealLine) {
      suffix = '4';
    } else {
      suffix = input.paymentState === 'paid' || input.paymentState === 'reversed' ? '2' : '1';
    }
  } else {
    suffix = '1';
  }
  return prefix + suffix;
}

/** _get_move_typecode (pdp_flow_xml_builder.py:677-682). */
export function getMoveTypecode(input: {
  readonly moveType: string;
  readonly isSelfBilling: boolean;
}): string {
  const isCreditNote = input.moveType === 'out_refund' || input.moveType === 'in_refund';
  if (input.isSelfBilling) {
    return isCreditNote ? '261' : '389';
  }
  return isCreditNote ? '381' : '380';
}

export interface LineCategoryTax {
  readonly amount: number;
  readonly amountType: string;
  readonly taxScope?: string | null;
  readonly isOss?: boolean;
}

/** _get_line_category_code (pdp_flow_xml_builder.py:278-290). */
export function getLineCategoryCode(input: {
  readonly taxes: readonly LineCategoryTax[];
  /** tax_ids.flatten_taxes_hierarchy(); defaults to taxes. */
  readonly flattenedTaxes?: readonly LineCategoryTax[];
  readonly amountPrecision: number;
}): 'TNT1' | 'TPS1' | 'TLB1' {
  const hasOssTax = input.taxes.some((tax) => tax.isOss);
  const flattened = input.flattenedTaxes ?? input.taxes;
  const hasOnlyZeroRateTaxes = flattened
    .filter((tax) => tax.amountType !== 'fixed')
    .every((tax) => floatIsZero(tax.amount, { precisionDigits: input.amountPrecision }));
  if (hasOssTax || hasOnlyZeroRateTaxes) {
    return 'TNT1';
  }
  if (input.taxes.some((tax) => tax.taxScope === 'service')) {
    return 'TPS1';
  }
  return 'TLB1';
}

/** _split_moves_by_transaction_type (pdp_flow_xml_builder.py:76-89). */
export function splitMovesByTransactionType(input: {
  readonly operationType: 'sale' | 'purchase';
  readonly moves: readonly {
    readonly id: number;
    readonly transactionType: 'b2c' | 'b2bi' | null;
  }[];
}): { readonly b2c: readonly number[]; readonly b2bi: readonly number[] } {
  if (input.operationType === 'purchase') {
    return { b2c: [], b2bi: input.moves.map((move) => move.id) };
  }
  return {
    b2c: input.moves.filter((move) => move.transactionType === 'b2c').map((move) => move.id),
    b2bi: input.moves.filter((move) => move.transactionType === 'b2bi').map((move) => move.id),
  };
}

/** _get_tax_codes_and_exemption's local normalisation (pdp_flow_xml_builder.py:643-653). */
export function normalizeTaxCode(input: {
  readonly taxCode: string | null | undefined;
  readonly exemptionCode: string | null | undefined;
  readonly exemptionReason: string | null | undefined;
}): {
  readonly taxCode: string;
  readonly exemptionCode: string | null;
  readonly exemptionReason: string | null;
} {
  const taxCode = input.taxCode ?? '';
  if (!VALID_TAX_CODES.has(taxCode)) {
    return { taxCode: 'S', exemptionCode: null, exemptionReason: null };
  }
  let exemptionReason = input.exemptionReason ?? null;
  if (taxCode === 'E' && !exemptionReason) {
    exemptionReason = 'Exempt from tax';
  }
  return { taxCode, exemptionCode: input.exemptionCode ?? null, exemptionReason };
}
