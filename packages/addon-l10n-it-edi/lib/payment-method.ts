// Italian payment methods (ModalitaPagamento MPxx).
//
// Source: odoo-old/addons/l10n_it_edi/models/account_payment_method_line.py
//   L10N_IT_PAYMENT_METHOD_SELECTION        :4-28
//   L10N_IT_PAYMENT_METHOD_MAPPING          :30-34
//   _compute_l10n_it_payment_method         :47-50
//   _get_l10n_it_payment_method_selection_code :52-53
// and account_move.py:156-169 (_compute_l10n_it_payment_method).

/** One MPxx code and its label, in Odoo's declaration order. */
export const L10N_IT_PAYMENT_METHOD_SELECTION: readonly (readonly [string, string])[] = [
  ['MP01', 'MP01 - Cash'],
  ['MP02', 'MP02 - Check'],
  ['MP03', "MP03 - Cashier's check"],
  ['MP04', 'MP04 - Cash at the Treasury'],
  ['MP05', 'MP05 - Wire transfer'],
  ['MP06', 'MP06 - Promissory note'],
  ['MP07', 'MP07 - Bank slip'],
  ['MP08', 'MP08 - Payment card'],
  ['MP09', 'MP09 - RID'],
  ['MP10', 'MP10 - RID users'],
  ['MP11', 'MP11 - Fast RID'],
  ['MP12', 'MP12 - RIBA'],
  ['MP13', 'MP13 - MAV'],
  ['MP14', 'MP14 - Treasury receipt'],
  ['MP15', 'MP15 - Transfer of special accounting accounts'],
  ['MP16', 'MP16 - Bank direct debit'],
  ['MP17', 'MP17 - Postal domiciliation'],
  ['MP18', 'MP18 - Postal account slip'],
  ['MP19', 'MP19 - SEPA Direct Debit'],
  ['MP20', 'MP20 - SEPA Direct Debit CORE'],
  ['MP21', 'MP21 - SEPA Direct Debit B2B'],
  ['MP22', 'MP22 - Withholding from sums already collected'],
  ['MP23', 'MP23 - PagoPA'],
];

/** The Odoo payment method code to Italian code mapping (:30-34). */
export const L10N_IT_PAYMENT_METHOD_MAPPING: Readonly<Record<string, string>> = {
  riba: 'MP12',
  sdd: 'MP19',
  check_printing: 'MP02',
};

/** _get_l10n_it_payment_method_selection_code (:52-53): every MPxx code. */
export function getPaymentMethodSelectionCodes(): string[] {
  return L10N_IT_PAYMENT_METHOD_SELECTION.map(([code]) => code);
}

/**
 * _compute_l10n_it_payment_method (:47-50): only Italian companies get a
 * value; the default is MP05 (wire transfer).
 */
export function paymentMethodLineCode(
  paymentMethodCode: string | false | null | undefined,
  companyCountryCode: string,
): string | undefined {
  if (companyCountryCode !== 'IT') return undefined;
  return (paymentMethodCode && L10N_IT_PAYMENT_METHOD_MAPPING[paymentMethodCode]) || 'MP05';
}

/**
 * The wizard compute of odoo-old/addons/l10n_it_edi/wizard/account_payment_register.py:8-25:
 * with a single invoice carrying an Italian payment method, the first
 * available method line with the same code is selected. Returns undefined when
 * the base compute keeps its choice.
 */
export function matchPaymentMethodLine(
  movePaymentMethod: string | false | null,
  availableLines: readonly { readonly l10nItPaymentMethod?: string | false | null }[],
): number | undefined {
  if (!movePaymentMethod) return undefined;
  const index = availableLines.findIndex((line) => line.l10nItPaymentMethod === movePaymentMethod);
  return index === -1 ? undefined : index;
}

export interface ItPaymentMethodMoveInput {
  readonly countryCode?: string | false | null;
  readonly isSaleDocument: boolean;
  readonly preferredPaymentMethodCode?: string | false | null;
  readonly partnerInboundPaymentMethodCode?: string | false | null;
}

/**
 * _compute_l10n_it_payment_method (account_move.py:150-169): non-sale
 * documents are MP05; sale documents take the preferred payment method
 * line, then the partner's inbound line, then MP05. null for non-Italian
 * moves, which Odoo leaves untouched.
 */
export function moveItalianPaymentMethod(input: ItPaymentMethodMoveInput): string | null {
  if (input.countryCode !== 'IT') return null;
  if (!input.isSaleDocument) return 'MP05';
  return input.preferredPaymentMethodCode || input.partnerInboundPaymentMethodCode || 'MP05';
}
