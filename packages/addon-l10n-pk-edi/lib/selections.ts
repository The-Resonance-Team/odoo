// Selection tables and label lookups of the Pakistan FBR e-invoicing.
// Source: odoo-old/addons/l10n_pk_edi/ at Odoo 20 commit 67611077d3ee.
// The ORM fields carrying these selections are storage; these are their values
// and the exact fallback each Odoo lookup uses.

export interface SelectionEntry {
  readonly code: string;
  readonly label: string;
}

/** SALE_TYPE (data/l10n_pk_edi_data.py:1-28). */
export const PK_SALE_TYPES: readonly SelectionEntry[] = [
  { code: '75', label: 'Goods at standard rate (default)' },
  { code: '24', label: 'Goods at Reduced Rate' },
  { code: '80', label: 'Goods at zero-rate' },
  { code: '85', label: 'Petroleum Products' },
  { code: '62', label: 'Electricity Supply to Retailers' },
  { code: '129', label: 'SIM' },
  { code: '77', label: 'Gas to CNG stations' },
  { code: '122', label: 'Mobile Phones' },
  { code: '25', label: 'Processing/Conversion of Goods' },
  { code: '23', label: '3rd Schedule Goods' },
  { code: '21', label: 'Goods (FED in ST Mode)' },
  { code: '22', label: 'Services (FED in ST Mode)' },
  { code: '18', label: 'Services' },
  { code: '81', label: 'Exempt goods' },
  { code: '82', label: 'DTRE goods' },
  { code: '130', label: 'Cotton ginners' },
  { code: '132', label: 'Electric Vehicle' },
  { code: '134', label: 'Cement / Concrete Block' },
  { code: '84', label: 'Telecommunication services' },
  { code: '123', label: 'Steel melting and re-rolling' },
  { code: '125', label: 'Ship breaking' },
  { code: '115', label: 'Potassium Chlorate' },
  { code: '178', label: 'CNG Sales' },
  { code: '181', label: 'Toll Manufacturing' },
  { code: '138', label: 'Non-Adjustable Supplies' },
  { code: '139', label: 'Goods as per SRO.297(|)/2023' },
];

/** l10n_pk_edi_uom_code (models/uom_uom.py:7-44). */
export const PK_FBR_UOM_CODES: readonly SelectionEntry[] = [
  { code: '3', label: 'MT' },
  { code: '4', label: 'Bill of lading' },
  { code: '5', label: 'SET' },
  { code: '6', label: 'KWH' },
  { code: '8', label: '40KG' },
  { code: '9', label: 'Liter' },
  { code: '11', label: 'SqY' },
  { code: '12', label: 'Bag' },
  { code: '13', label: 'KG' },
  { code: '46', label: 'MMBTU' },
  { code: '48', label: 'Meter' },
  { code: '50', label: 'Pcs' },
  { code: '53', label: 'Carat' },
  { code: '55', label: 'Cubic Metre' },
  { code: '57', label: 'Dozen' },
  { code: '59', label: 'Gram' },
  { code: '61', label: 'Gallon' },
  { code: '63', label: 'Kilogram' },
  { code: '65', label: 'Pound' },
  { code: '67', label: 'Timber Logs' },
  { code: '69', label: 'Numbers, pieces, units' },
  { code: '71', label: 'Packs' },
  { code: '73', label: 'Pair' },
  { code: '75', label: 'Square Foot' },
  { code: '77', label: 'Square Metre' },
  { code: '79', label: 'Thousand Unit' },
  { code: '81', label: 'Mega Watt' },
  { code: '83', label: 'Foot' },
  { code: '85', label: 'Barrels' },
  { code: '87', label: 'NO' },
  { code: '88', label: 'Others' },
  { code: '96', label: '1000 kWh' },
];

/** FBR_UOM_CODE_OTHERS (models/account_move.py:13): the fallback FBR unit code. */
export const FBR_UOM_CODE_OTHERS = '88';

/** l10n_pk_edi_fbr_customer_status (models/res_partner.py:9-17). */
export const PK_FBR_CUSTOMER_STATUSES: readonly SelectionEntry[] = [
  { code: 'not_checked', label: 'Not Checked' },
  { code: 'registered', label: 'Registered' },
  { code: 'unregistered', label: 'Unregistered' },
];

/** l10n_pk_edi_status (models/account_move.py:44-56). */
export const PK_EDI_STATUSES: readonly SelectionEntry[] = [
  { code: 'to_send', label: 'To Send' },
  { code: 'sent', label: 'Valid' },
  { code: 'failed', label: 'Invalid' },
  { code: 'sent_test', label: 'Valid (Test)' },
];

/** PROVINCE_FBR_NAMES (models/account_move.py:14-22). */
export const PK_PROVINCE_FBR_NAMES: Readonly<Record<string, string>> = {
  'PK-JK': 'AZAD JAMMU AND KASHMIR',
  'PK-BA': 'BALOCHISTAN',
  'PK-GB': 'GILGIT BALTISTAN',
  'PK-IS': 'CAPITAL TERRITORY',
  'PK-KP': 'KHYBER PAKHTUNKHWA',
  'PK-PB': 'PUNJAB',
  'PK-SD': 'SINDH',
};

/** _l10n_pk_edi_sale_type_rate_overrides (models/account_move.py:278-284). */
export const PK_SALE_TYPE_RATE_OVERRIDES: Readonly<Record<string, string>> = {
  '81': 'Exempt',
};

/** IAP_ERROR_MESSAGE (models/iap_account.py:14-21). */
export const PK_IAP_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  error_subscription: 'An error has occurred when trying to verify your subscription.',
  dbuuid_not_exist: 'Your database UUID does not exist.',
  not_enterprise: 'You do not have an Odoo Enterprise subscription.',
  not_prod_env: 'Your database is not used for a production environment.',
  not_active_db: 'Your database is not yet activated.',
  limit_call_reached: 'You reached the call limit. Please try again in a moment.',
};

/** The two EDI options _get_all_extra_edis adds (models/account_move_send.py:17-36). */
export const PK_EXTRA_EDI_LABELS: Readonly<Record<string, string>> = {
  l10n_pk_edi: 'To FBR',
  l10n_pk_edi_test: 'To FBR (Test)',
};

function selectionMap(entries: readonly SelectionEntry[]): ReadonlyMap<string, string> {
  return new Map(entries.map((entry) => [entry.code, entry.label]));
}

const SALE_TYPE_LABELS = selectionMap(PK_SALE_TYPES);
const UOM_LABELS = selectionMap(PK_FBR_UOM_CODES);
const CUSTOMER_STATUS_LABELS = selectionMap(PK_FBR_CUSTOMER_STATUSES);

/**
 * The sale-type label FBR receives (models/account_move.py:216-218 and
 * :251-253): the English selection label, falling back to
 * 'Goods at standard rate' (not the full '(default)' label) for an unknown code.
 */
export function saleTypeLabel(code: string | false | null | undefined): string {
  return (code ? SALE_TYPE_LABELS.get(code) : undefined) ?? 'Goods at standard rate';
}

/**
 * The FBR UoM label (models/account_move.py:245): an unset code reads as
 * '88' (Others), and an unknown code also falls back to 'Others'.
 */
export function fbrUomLabel(code: string | false | null | undefined): string {
  return UOM_LABELS.get(code || FBR_UOM_CODE_OTHERS) ?? 'Others';
}

/**
 * The buyer registration label (models/account_move.py:310-314): the
 * selection label, falling back to 'Unregistered' for an unset or unknown value.
 */
export function fbrCustomerStatusLabel(status: string | false | null | undefined): string {
  return (status ? CUSTOMER_STATUS_LABELS.get(status) : undefined) ?? 'Unregistered';
}
