// Selection values and lookup tables of Odoo 20's l10n_ro_edi_stock.
// Source: odoo-old/addons/l10n_ro_edi_stock/models/stock_picking.py
//   OPERATION_TYPES                      :13-25
//   OPERATION_SCOPES                     :27-44
//   OPERATION_TYPE_TO_ALLOWED_SCOPE_CODES :46-50
//   LOCATION_TYPES                       :52
//   LOCATION_TYPE_MAP                    :54-63
//   _eu_country_vat                      :244-246
// and models/l10n_ro_edi_stock_document.py DOCUMENT_STATES :3-7
// and models/etransport_api.py SCHEMATRON_ERROR_ID_PATTERN :8, ETRANSPORT_URLS :10-13.

/** Odoo selection entries as [technical code, English label]. */
export type SelectionEntry<Code extends string = string> = readonly [code: Code, label: string];

/** OPERATION_TYPES (stock_picking.py:13-25): eTransport operation type codes. */
export const OPERATION_TYPES = [
  ['10', 'Intra-community purchase'],
  ['12', 'Operations in lohn system (EU) - input'],
  ['14', 'Stocks available to the customer (Call-off stock) - entry'],
  ['20', 'Intra-Community delivery'],
  ['22', 'Operations in lohn system (EU) - exit'],
  ['24', 'Stocks available to the customer (Call-off stock) - exit'],
  ['30', 'Transport on the national territory'],
  ['40', 'Import'],
  ['50', 'Export'],
  ['60', 'Intra-community transaction - Entry for storage/formation of new transport'],
  ['70', 'Intra-community transaction - Exit after storage/formation of new transport'],
] as const satisfies readonly SelectionEntry[];

export type OperationTypeCode = (typeof OPERATION_TYPES)[number][0];

/** OPERATION_SCOPES (stock_picking.py:27-44): eTransport operation scope codes. */
export const OPERATION_SCOPES = [
  ['101', 'Marketing'],
  ['201', 'Output'],
  ['301', 'Gratuities'],
  ['401', 'Commercial equipment'],
  ['501', 'Fixed assets'],
  ['601', 'Own consumption'],
  ['703', 'Delivery operations with installation'],
  ['704', 'Transfer between managements'],
  ['705', 'Goods made available to the customer'],
  ['801', 'Financial/operational leasing'],
  ['802', 'Goods under warranty'],
  ['901', 'Exempt operations'],
  ['1001', 'Investment in progress'],
  ['1101', 'Donations, help'],
  ['9901', 'Other'],
  ['9999', 'Same with operation'],
] as const satisfies readonly SelectionEntry[];

export type OperationScopeCode = (typeof OPERATION_SCOPES)[number][0];

/**
 * OPERATION_TYPE_TO_ALLOWED_SCOPE_CODES (stock_picking.py:46-50): the scopes
 * each operation type narrows to. Types absent from the map allow only 9999.
 */
export const OPERATION_TYPE_TO_ALLOWED_SCOPE_CODES: Readonly<
  Record<string, readonly OperationScopeCode[]>
> = {
  '10': [
    '101',
    '201',
    '301',
    '401',
    '501',
    '601',
    '703',
    '801',
    '802',
    '901',
    '1001',
    '1101',
    '9901',
  ],
  '20': ['101', '301', '703', '801', '802', '9901'],
  '30': ['101', '704', '705', '9901'],
};

/** LOCATION_TYPES (stock_picking.py:52): how a route endpoint is identified. */
export const LOCATION_TYPES = [
  ['location', 'Location'],
  ['bcp', 'Border Crossing Point'],
  ['customs', 'Customs Office'],
] as const satisfies readonly SelectionEntry[];

export type LocationTypeCode = (typeof LOCATION_TYPES)[number][0];

/**
 * LOCATION_TYPE_MAP (stock_picking.py:54-63): for each route side, the
 * operation type that unlocks customs offices and the operation types that
 * unlock border crossing points. Odoo keys are customs_code / bcp_codes.
 */
export const LOCATION_TYPE_MAP = {
  start: {
    customsCode: '40',
    bcpCodes: ['10', '12', '14', '60'],
  },
  end: {
    customsCode: '50',
    bcpCodes: ['10', '20', '22', '24', '70'],
  },
} as const;

export type LocationSide = keyof typeof LOCATION_TYPE_MAP;

/**
 * DOCUMENT_STATES (l10n_ro_edi_stock_document.py:3-7): the states added to
 * l10n_ro_edi.document by selection_add.
 */
export const DOCUMENT_STATES = [
  ['stock_sent', 'Sent'],
  ['stock_sending_failed', 'Error'],
  ['stock_validated', 'Validated'],
] as const satisfies readonly SelectionEntry[];

export type StockDocumentState = (typeof DOCUMENT_STATES)[number][0];

/**
 * _eu_country_vat (stock_picking.py:244-246): Romania's eTransport expects
 * Greece under its EU VAT prefix EL instead of its ISO country code GR.
 */
export const EU_COUNTRY_VAT: Readonly<Record<string, string>> = { GR: 'EL' };

/** ETRANSPORT_URLS (etransport_api.py:10-13): ANAF eTransport API roots. */
export const ETRANSPORT_URLS = {
  test: 'https://api.anaf.ro/test/ETRANSPORT/ws/v1',
  prod: 'https://api.anaf.ro/prod/ETRANSPORT/ws/v1',
} as const;

export type EtransportEnvironment = keyof typeof ETRANSPORT_URLS;

/**
 * SCHEMATRON_ERROR_ID_PATTERN (etransport_api.py:8): a schematron error id
 * such as BR-001 or BR-CL-123. Python's \d matches any Unicode decimal digit,
 * so the port uses \p{Nd} rather than JavaScript's ASCII-only \d.
 */
export const SCHEMATRON_ERROR_ID_PATTERN = /BR-(?:CL-)?\p{Nd}{3}/u;
