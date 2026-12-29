export const TEST_BASE_URL = 'https://api.terminal.iacc.global.worldline-solutions.com';
export const PROD_BASE_URL = 'https://api.terminal.global.worldline-solutions.com';

export const PROTOCOL_VERSION = '5.1-WL2.1.1';
export const INTEGRATOR_ID = '175d97a0-2a88-4413-b920-e90037b582ac';
export const SALE_SOFTWARE_VERSION = 'Odoo Point Of Sale 1.0.2';
export const NUMBER_OF_RETRIES = 3;
export const TIMEOUT_MS = 10_000;

export const WORLDLINE_PROVIDER = 'worldline_api';
export const WORLDLINE_WEBHOOK_PATH = '/pos_worldline/webhook';
export const WORLDLINE_TEST_IMAGE_PATH = 'pos_worldline/static/img/pos_logo_connected.png';

export const WEBHOOK_ACCEPTED_MESSAGE_FUNCTIONS = new Set([
  'SaleFinancialServiceResponse',
  'Abort',
]);
