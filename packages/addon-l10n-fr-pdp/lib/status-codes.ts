// Pure status tables and their lookups for Odoo 20 l10n_fr_pdp.
// Source: odoo-old/addons/l10n_fr_pdp/models/account_peppol_response.py:9-44
//         odoo-old/addons/l10n_fr_pdp/models/account_edi_proxy_user.py:30-88
//         odoo-old/addons/l10n_fr_pdp/models/account_move.py:17-24
//         odoo-old/addons/l10n_fr_pdp/models/pdp_flow.py:16-27
//         odoo-old/addons/l10n_fr_pdp/models/pdp_flow_xml_builder.py:10-20
//         odoo-old/addons/l10n_fr_pdp/wizard/pdp_response_wizard.py:5,16-57

/** Additional response codes of the French flows (account_peppol_response.py:9-29). */
export const NEW_STATUSES: ReadonlyMap<string, string> = new Map([
  ['submitted', 'Submitted'],
  ['made_available', 'Made Available'],
  ['refused', 'Refused'],
  ['cancelled', 'Cancelled'],
  ['sent', 'Sent'],
  ['suspended', 'Suspended'],
  ['completed', 'Completed'],
  ['in_hand', 'In Hand'],
  ['partially_approved', 'Partially Approved'],
  ['contested', 'Contested'],
  ['payment_sent', 'Payment Sent'],
  ['endorsed', 'Endorsed'],
  ['routing_error', 'Routing Error'],
  ['direct_payment_requested', 'Direct Payment Requested'],
  ['factored', 'Factored'],
  ['factored_confidential', 'Factored Confidentially'],
  ['payee_account_changed', 'Payee Account Changed'],
  ['not_factored', 'Not Factored'],
]);

/** PPF/Peppol codes plus the French additions (account_peppol_response.py:31-37). */
export const PDP_STATUSES: ReadonlyMap<string, string> = new Map([
  ['AB', 'Received'],
  ['AP', 'Approved'],
  ['PD', 'Payment'],
  ['RE', 'Rejected'],
  ...NEW_STATUSES,
]);

/** Peppol code to the PDP response status sent to the platform (account_peppol_response.py:39-44). */
export const PEPPOL_TO_PDP_STATUS: ReadonlyMap<string, string> = new Map([
  ['AB', 'received'],
  ['AP', 'approved'],
  ['PD', 'paid'],
  ['RE', 'rejected'],
]);

/** Process condition codes of the Approved Platform (account_edi_proxy_user.py:30-53). */
export const PROCESS_CONDITION_CODE_TO_RESPONSE_CODE_PDP: ReadonlyMap<string, string> = new Map([
  ['200', 'submitted'],
  ['201', 'sent'],
  ['202', 'AB'],
  ['203', 'made_available'],
  ['204', 'in_hand'],
  ['205', 'AP'],
  ['206', 'partially_approved'],
  ['207', 'contested'],
  ['208', 'suspended'],
  ['209', 'completed'],
  ['210', 'refused'],
  ['211', 'payment_sent'],
  ['212', 'PD'],
  ['213', 'RE'],
  ['214', 'endorsed'],
  ['220', 'cancelled'],
  ['221', 'routing_error'],
  ['224', 'direct_payment_requested'],
  ['225', 'factored'],
  ['226', 'factored_confidential'],
  ['227', 'payee_account_changed'],
  ['228', 'not_factored'],
]);

/** Process condition codes of the PPF (account_edi_proxy_user.py:55-65). */
export const PROCESS_CONDITION_CODE_TO_RESPONSE_CODE_PPF: ReadonlyMap<string, string> = new Map([
  ['500', 'AB'],
  ['501', 'RE'],
  ['250', 'AP'],
  ['251', 'refused'],
  ['300', 'AP'],
  ['301', 'refused'],
  ['400', 'AP'],
  ['401', 'refused'],
  ['601', 'refused'],
]);

/** The two maps merged (account_edi_proxy_user.py:67-70). */
export const PROCESS_CONDITION_CODE_TO_RESPONSE_CODE: ReadonlyMap<string, string> = new Map([
  ...PROCESS_CONDITION_CODE_TO_RESPONSE_CODE_PDP,
  ...PROCESS_CONDITION_CODE_TO_RESPONSE_CODE_PPF,
]);

/** Flow 10 transport codes (account_edi_proxy_user.py:72-77). */
export const FLOW_10_PPF_STATUS: ReadonlyMap<string, { state: string; label: string }> = new Map([
  ['300', { state: 'completed', label: 'Deposited' }],
  ['301', { state: 'error', label: 'Rejected' }],
  ['500', { state: 'sent', label: 'Admissible' }],
  ['501', { state: 'error', label: 'Inadmissible' }],
]);

/** FLOW_10_PPF_STATUS with Odoo's ('error', 'Unknown') fallback. */
export function getFlow10PpfStatus(code: string | null | undefined): {
  state: string;
  label: string;
} {
  return (code != null && FLOW_10_PPF_STATUS.get(code)) || { state: 'error', label: 'Unknown' };
}

/** Inverse of the PDP map (account_edi_proxy_user.py:79). */
export const STATUS_TO_PROCESS_CONDITION_CODE_PDP: ReadonlyMap<string, string> = new Map(
  [...PROCESS_CONDITION_CODE_TO_RESPONSE_CODE_PDP].map(([code, status]) => [status, code]),
);

/** Process condition code to response code, unchanged when unknown. */
export function getProcessConditionResponseCode(
  code: string | null | undefined,
): string | null | undefined {
  if (code == null) {
    return code;
  }
  return PROCESS_CONDITION_CODE_TO_RESPONSE_CODE.get(code) ?? code;
}

/** Response code back to its PDP process condition code, if any. */
export function getResponseProcessConditionCode(status: string): string | undefined {
  return STATUS_TO_PROCESS_CONDITION_CODE_PDP.get(status);
}

/** Payment characteristic type labels (account_edi_proxy_user.py:81-88). */
export const PAYMENT_TYPE_CODES: ReadonlyMap<string, string> = new Map([
  ['RAP', 'Amount remaining to be paid'],
  ['ESC', 'Discount granted'],
  ['RAB', 'Rebate granted'],
  ['REM', 'Allowance granted'],
  ['MPA', 'Amount paid'],
  ['MEN', 'Amount collected (including tax)'],
]);

/** Flow numbers of account.peppol.response.pdp_flow_number (account_peppol_response.py:58-66). */
export const PDP_FLOW_NUMBERS: ReadonlyMap<string, string> = new Map([
  ['1', 'Tax Extract'],
  ['2', 'Status'],
  ['6', 'Mandatory Status'],
  ['10', 'Report'],
]);

/** Flow states: a sent flow and its moves stay immutable (pdp_flow.py:16-27). */
export const FLOW_OPEN_STATES_SELECTION: readonly (readonly [string, string])[] = [
  ['ready', 'Ready'],
];
export const FLOW_SENT_STATES_SELECTION: readonly (readonly [string, string])[] = [
  ['error', 'Error'],
  ['sent', 'Sent'],
  ['completed', 'Completed'],
];
export const FLOW_OPEN_STATES: readonly string[] = FLOW_OPEN_STATES_SELECTION.map(
  ([value]) => value,
);
export const FLOW_SENT_STATES: readonly string[] = FLOW_SENT_STATES_SELECTION.map(
  ([value]) => value,
);

/** Tax category codes accepted in Flow 10 (pdp_flow_xml_builder.py:10-19). */
export const VALID_TAX_CODES: ReadonlySet<string> = new Set(['S', 'E', 'AE', 'K', 'G', 'O', 'Z']);

/** VAT rates the French e-reporting accepts (account_move.py:19). */
export const VALID_PDP_TAX_RATES: ReadonlySet<number> = new Set([
  0, 0.9, 1.05, 1.75, 2.1, 5.5, 7, 8.5, 9.2, 9.6, 10, 13, 19.6, 20, 20.6,
]);

/** Payment characteristic type codes counted as collected (account_move.py:17). */
export const PAID_CODES: ReadonlySet<string> = new Set(['ESC', 'RAB', 'REM', 'MPA', 'MEN']);

/**
 * G1_05 move-name rule (account_move.py:18): no leading or trailing space, no
 * two consecutive spaces, 1-20 characters from letters, digits, space, -, _ and
 * /.
 */
export const G1_05_RE = /^(?! )(?!.*  )[A-Za-z0-9+\-_/ ]{1,20}(?<! )$/;

/** Move fields whose tracking posts an e-reporting status message (account_move.py:20-23). */
export const PDP_TRACKED_FIELDS: ReadonlySet<string> = new Set([
  'l10n_fr_pdp_last_flow_id',
  'l10n_fr_pdp_status',
]);

/** Response statuses that require a reason code (pdp_response_wizard.py:5). */
export const REASON_REQUIRING_STATUSES: ReadonlySet<string> = new Set(['refused', 'suspended']);

/** Response wizard status selection (pdp_response_wizard.py:16-28). */
export const RESPONSE_STATUS_SELECTION: readonly (readonly [string, string])[] = [
  ['PD', 'Paid'],
  ['cancelled', 'Cancelled'],
  ['suspended', 'Suspended'],
  ['refused', 'Refused'],
  ['AP', 'Approved'],
  ['in_hand', 'In Hand'],
  ['completed', 'Completed'],
];

/** _compute_available_statuses (pdp_response_wizard.py:120-135): sale or purchase statuses. */
export function getAvailableResponseStatuses(category: 'sale' | 'purchase'): string[] {
  return category === 'sale' ? ['PD', 'cancelled', 'completed'] : ['refused', 'AP', 'suspended'];
}
