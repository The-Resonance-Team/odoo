// Constant tables of Odoo 20 l10n_ae_ubl_pint.
// Source: odoo-old/addons/l10n_ae_ubl_pint/models/
//   account_edi_xml_pint_ae.py:8-16   AE_COUNTRY_SUBENTITY_CODES
//   account_tax.py:3-8               AE_EXEMPTION_REASON_CODES
//   account_tax.py:11                AE_TAX_CATEGORY_CODES
//   product_template.py:5-11         L10N_AE_GOODS_SERVICE_TYPE_SELECTION
//   account_payment_term.py:7-21     l10n_ae_billing_frequency selection
//   l10n_ae_transaction_type.py:16-30 transaction type selection
//   account_move.py:6-13             CREDIT_NOTE_REASONS
//   res_partner.py:10-16             registration identifier type selection
//   res_company.py:12-38             Peppol document types

/** ibr-128-ae: the 3-letter emirate code per Odoo state code. */
export const AE_COUNTRY_SUBENTITY_CODES: Readonly<Record<string, string>> = {
  AZ: 'AUH', // Abu Dhabi
  AJ: 'AJM', // Ajman
  DU: 'DXB', // Dubai
  FU: 'FUJ', // Fujairah
  RK: 'RAK', // Ras al-Khaimah
  SH: 'SHJ', // Sharjah
  UQ: 'UAQ', // Umm al-Quwain
};

/** The UNCL5305 codes PINT AE aligns (account_tax.py:11). */
export const AE_TAX_CATEGORY_CODES: readonly string[] = ['S', 'E', 'O', 'AE', 'Z', 'N'];

/** account_tax.py:3-8: the AE exemption reason code selection. */
export const AE_EXEMPTION_REASON_CODES: readonly (readonly [code: string, label: string])[] = [
  ['DL8.46.1', 'Certain financial services'],
  ['DL8.46.2', 'Supply of residential units (lease or sale)'],
  ['DL8.46.3', 'Bare land'],
  ['DL8.46.4', 'Local passenger transport'],
];

/** product_template.py:5-11: the AE-GoodsType code list (cbc:NatureCode). */
export const AE_GOODS_SERVICE_TYPE_SELECTION: readonly (readonly [code: string, label: string])[] =
  [
    ['DL8.48.8.2', 'Electronic Devices'],
    ['DL8.48.8.1', 'Gold and Diamonds'],
    ['DL8.48.3.1', 'Crude or refined oil'],
    ['DL8.48.3.2', 'Unprocessed or processed natural gas'],
    ['DL8.48.3.3', 'Pure hydrocarbons'],
  ];

/** account_payment_term.py:7-21: the billing frequency (BTAE-06) selection. */
export const AE_BILLING_FREQUENCY_SELECTION: readonly (readonly [code: string, label: string])[] = [
  ['DLY', 'Daily'],
  ['WKY', 'Weekly'],
  ['Q15', 'Once in 15 days'],
  ['MTH', 'Monthly'],
  ['Q45', 'Once in 45 days'],
  ['Q60', 'Once in 60 days'],
  ['QTR', 'Quarterly'],
  ['YRL', 'Yearly'],
  ['HYR', 'Half-Yearly'],
  ['OTH', 'Others'],
];

/** l10n_ae_transaction_type.py:16-30: one flag position per transaction type (BTAE-02). */
export const AE_TRANSACTION_TYPE_SELECTION: readonly (readonly [code: string, label: string])[] = [
  ['10000000', 'Free Trade Zone'],
  ['01000000', 'Deemed Supply'],
  ['00100000', 'Profit Margin Scheme'],
  ['00010000', 'Summary'],
  ['00001000', 'Continuous Supply'],
  ['00000100', 'Disclosed Agent Billing'],
  ['00000010', 'Supply through e-commerce'],
  ['00000001', 'Exports'],
];

/** account_move.py:6-13: the credit note reason (BTAE-03) selection. */
export const AE_CREDIT_NOTE_REASONS: readonly (readonly [code: string, label: string])[] = [
  ['DL8.61.1.A', 'Supply was cancelled'],
  ['DL8.61.1.B', 'Tax treatment changed due to change in nature of supply'],
  ['DL8.61.1.C', 'Previously agreed consideration was altered (e.g. bad debt relief)'],
  ['DL8.61.1.D', 'Recipient returned goods or services in full or in part'],
  ['DL8.61.1.E', 'Tax was charged or tax treatment was applied in error'],
  ['VD', 'Volume Discount'],
];

/** res_partner.py:10-16: the legal registration identifier type (BTAE-15/BTAE-16). */
export const AE_REGISTRATION_IDENTIFIER_TYPES: readonly (readonly [code: string, label: string])[] =
  [
    ['TL', 'Commercial/Trade license'],
    ['EID', 'Emirates ID'],
    ['PAS', 'Passport'],
    ['CD', 'Cabinet Decision'],
  ];

/** res_company.py:12-38: the Peppol document types this addon registers. */
export const AE_PINT_DOCUMENT_TYPES: Readonly<Record<string, string>> = {
  'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:peppol:pint:billing-1@ae-1::2.1':
    'PINT AE UBL Invoice',
  'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:peppol:pint:billing-1@ae-1*::2.1':
    'PINT AE UBL Invoice (Wildcard)',
  'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:peppol:pint:billing-1@ae-1::2.1':
    'PINT AE UBL CreditNote',
  'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:peppol:pint:billing-1@ae-1*::2.1':
    'PINT AE UBL CreditNote (Wildcard)',
  'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:peppol:pint:selfbilling-1@ae-1::2.1':
    'PINT AE UBL Self-Billing Invoice',
  'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##urn:peppol:pint:selfbilling-1@ae-1*::2.1':
    'PINT AE UBL Self-Billing Invoice (Wildcard)',
  'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:peppol:pint:selfbilling-1@ae-1::2.1':
    'PINT AE UBL Self-Billing CreditNote',
  'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2::CreditNote##urn:peppol:pint:selfbilling-1@ae-1*::2.1':
    'PINT AE UBL Self-Billing CreditNote (Wildcard)',
};
