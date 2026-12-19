// Ported selections and country constants of Odoo 20 account_peppol.
// Sources:
//   odoo-old/addons/account_peppol/models/res_company.py:37-49
//     (account_peppol_proxy_state)
//   odoo-old/addons/account_peppol/models/account_move.py:16-30
//     (peppol_move_state)
//   odoo-old/addons/account_peppol/models/account_peppol_response.py:12-31
//     (response_code, peppol_state)
//   odoo-old/addons/account_peppol/models/account_peppol_clarification.py:8-11
//     (list_identifier)
//   odoo-old/addons/account_peppol/models/account_edi_proxy_user.py:39-40,173-174
//     (_get_peppol_proxy_types, _get_can_send_domain)
//   odoo-old/addons/account/models/company.py:36-52
//     (PEPPOL_DEFAULT_COUNTRIES, PEPPOL_MAILING_COUNTRIES, PEPPOL_LIST)
//   odoo-old/odoo/addons/base/models/res_country.py:40-42
//     (FR_AND_OVERSEAS_TERRITORIES)
//   odoo-old/addons/account_peppol/models/account_move_send.py:110
//     (info_always_on_countries)
// The fields themselves are storage and stay in the database schema; these
// are the selection values and membership helpers the pure decisions use.

import { PEPPOL_DEFAULT_COUNTRIES } from '@odoo/addon-account-edi-ubl-cii';

/** The countries Odoo defines directly in account_peppol (company.py:36-52). */

/** PEPPOL_MAILING_COUNTRIES (account/models/company.py:44-47): Peppol footnote in mails. */
export const PEPPOL_MAILING_COUNTRIES: readonly string[] = ['BE', 'LU', 'NL', 'SE', 'NO'];

/** PEPPOL_LIST (account/models/company.py:49-53): everywhere Peppol is accessible. */
export const PEPPOL_LIST: readonly string[] = [
  ...PEPPOL_DEFAULT_COUNTRIES,
  'AD',
  'AL',
  'AX',
  'BA',
  'BG',
  'BL',
  'GB',
  'GF',
  'GP',
  'GR',
  'HR',
  'HU',
  'IT',
  'LI',
  'MC',
  'ME',
  'MF',
  'MK',
  'MQ',
  'NC',
  'PF',
  'PL',
  'PM',
  'PT',
  'RE',
  'RO',
  'RS',
  'SK',
  'SM',
  'TF',
  'TR',
  'VA',
  'WF',
  'YT',
];

/** FR_AND_OVERSEAS_TERRITORIES (res_country.py:40-42). */
export const FR_AND_OVERSEAS_TERRITORIES: readonly string[] = [
  'FR',
  'BL',
  'GF',
  'GP',
  'MF',
  'MQ',
  'NC',
  'PF',
  'PM',
  'RE',
  'TF',
  'WF',
  'YT',
];

/** info_always_on_countries (account_move_send.py:110). */
export const PEPPOL_INFO_ALWAYS_ON_COUNTRIES: readonly string[] = [
  'BE',
  'FI',
  'LU',
  'LV',
  'NL',
  'NO',
  'SE',
  'FR',
];

export type Selection = readonly (readonly [string, string])[];

/** account_peppol_proxy_state (res_company.py:37-49). */
export const PEPPOL_PROXY_STATE_SELECTION: Selection = [
  ['not_registered', 'Not registered'],
  ['sender', 'Can send but not receive'],
  ['smp_registration', 'Can send, pending registration to receive'],
  ['receiver', 'Can send and receive'],
  ['rejected', 'Rejected'],
];

/** _get_can_send_domain (account_edi_proxy_user.py:173-174). */
export const PEPPOL_CAN_SEND_STATES: readonly string[] = ['sender', 'smp_registration', 'receiver'];

/** peppol_move_state (account_move.py:16-30). */
export const PEPPOL_MOVE_STATE_SELECTION: Selection = [
  ['ready', 'Ready to send'],
  ['to_send', 'Queued'],
  ['processing', 'Pending Reception'],
  ['done', 'Done'],
  ['AB', 'Received'],
  ['AP', 'Approved'],
  ['RE', 'Rejected'],
  ['error', 'Error'],
];

/** States that mean the document left the database (account_move.py:128-131). */
export const PEPPOL_NOT_SENT_STATES: readonly string[] = ['ready', 'to_send', 'error', 'skipped'];

/** response_code (account_peppol_response.py:12-21). */
export const PEPPOL_RESPONSE_CODE_SELECTION: Selection = [
  ['AB', 'Acknowledgement'],
  ['IP', 'In Process'],
  ['UQ', 'Under query'],
  ['CA', 'Conditionally accepted'],
  ['RE', 'Rejection'],
  ['AP', 'Approval'],
  ['PD', 'Paid'],
];

/** peppol_state (account_peppol_response.py:23-31). */
export const PEPPOL_RESPONSE_STATE_SELECTION: Selection = [
  ['processing', 'Pending Reception'],
  ['done', 'Done'],
  ['error', 'Error'],
  ['not_serviced', 'Not Serviced'],
];

/** list_identifier (account_peppol_clarification.py:8-11). */
export const PEPPOL_CLARIFICATION_LIST_IDENTIFIERS: readonly string[] = [
  'OPStatusReason',
  'OPStatusAction',
];

/** Peppol verification states (res_partner.py:30-40). */
export const PEPPOL_VERIFICATION_STATES: readonly string[] = [
  'not_verified',
  'not_valid',
  'not_valid_format',
  'valid',
];

/** _get_peppol_proxy_types (account_edi_proxy_user.py:39-40). */
export const PEPPOL_PROXY_TYPES: readonly string[] = ['peppol'];

/** Peppol EDI modes (peppol_registration.py:63-66, res_company.py:286-292). */
export const PEPPOL_EDI_MODES: readonly string[] = ['demo', 'test', 'prod'];

/** peppol_participation_role (res_config_settings.py:26-33). */
export const PEPPOL_PARTICIPATION_ROLES: readonly string[] = [
  'sending_and_receiving',
  'sending_only',
];

/** The EAS used by the demonstration mode (res_partner.py:21). */
export const PEPPOL_DEMO_EAS = 'odemo';

/** The French EAS routed to the Approved Platform instead of Peppol. */
export const PEPPOL_FRENCH_PDP_EAS = '0225';
