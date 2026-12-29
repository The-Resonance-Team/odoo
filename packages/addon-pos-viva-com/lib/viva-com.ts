// Pure ports of Odoo 20 pos_viva_com behavior (odoo-old/addons/pos_viva_com,
// pinned ref 67611077d3ee). ORM, HTTP, webhook dispatch, and frontend JS are
// out of scope; docs/diff/pos_viva_com.md maps every method.

export const VIVA_COM_PROVIDER = 'viva_com' as const;

export const VIVA_COM_TRANSACTION_PAYMENT_CREATED_EVENT = 1796 as const;

export const VIVA_COM_REQUIRED_CREDENTIALS = [
  'viva_com_merchant_id',
  'viva_com_api_key',
  'viva_com_client_id',
  'viva_com_client_secret',
  'viva_com_terminal_id',
] as const;

export type VivaComCredential = (typeof VIVA_COM_REQUIRED_CREDENTIALS)[number];

export type VivaComEndpoints = {
  account: string;
  api: string;
  webhook: string;
};

const TEST_ENDPOINTS: VivaComEndpoints = {
  account: 'https://demo-accounts.vivapayments.com',
  api: 'https://demo-api.vivapayments.com',
  webhook: 'https://demo.vivapayments.com',
};

const PROD_ENDPOINTS: VivaComEndpoints = {
  account: 'https://accounts.vivapayments.com',
  api: 'https://api.vivapayments.com',
  webhook: 'https://www.vivapayments.com',
};

// Odoo 20: pos.payment.method._viva_com_{account,api,webhook}_get_endpoint
export function getVivaComEndpoints(testMode: boolean): VivaComEndpoints {
  return testMode ? { ...TEST_ENDPOINTS } : { ...PROD_ENDPOINTS };
}

export function getVivaComBearerTokenEndpoint(testMode: boolean): string {
  return `${getVivaComEndpoints(testMode).account}/connect/token`;
}

export function getVivaComApiEndpoint(testMode: boolean, path: string): string {
  return `${getVivaComEndpoints(testMode).api}/ecr/v1/${path}`;
}

export function getVivaComTransactionEndpoint(testMode: boolean, transactionId: string): string {
  return `${getVivaComEndpoints(testMode).webhook}/api/transactions/${transactionId}`;
}

// Odoo 20: pos.payment.method._compute_viva_com_webhook_endpoint
export function computeVivaComWebhookEndpoint(input: {
  webBaseUrl: string;
  companyId: number | string;
  verificationKey: string | null | undefined;
}): string {
  return `${input.webBaseUrl}/pos_viva_com/notification?company_id=${input.companyId}&token=${input.verificationKey ?? ''}`;
}

// Odoo 20: pos.payment.method._check_viva_com_credentials
export function hasVivaComCredentials(
  values: Partial<Record<VivaComCredential, unknown>>,
): boolean {
  return VIVA_COM_REQUIRED_CREDENTIALS.every((field) => Boolean(values[field]));
}

export type ParsedMerchantTrns = {
  sessionId: string;
  posSessionId: string | null;
};

// Odoo 20: pos.payment.method._retrieve_session_id splits MerchantTrns as
// "<sessionId>/<pos_session_id>"; pos.payment._viva_com_verify_transactions
// takes the first segment as the transaction's session id.
export function parseMerchantTrns(
  merchantTrns: string | null | undefined,
): ParsedMerchantTrns | null {
  if (!merchantTrns) {
    return null;
  }
  const [sessionId, posSessionId = null] = merchantTrns.split('/');
  if (!sessionId) {
    return null;
  }
  return { sessionId, posSessionId };
}

// Odoo 20: PosVivaComController._create_dynamic_link
export function buildVivaComRedirectLink(baseUrl: string, redirectPath: string): string {
  const originalLink = `${baseUrl}${redirectPath}`;
  const params = new URLSearchParams({ link: originalLink });
  return `https://redirect-url.email/?${params.toString()}`;
}

export function getVivaComBearerAuthHeader(accessToken: string): string {
  return `Bearer ${accessToken}`;
}
