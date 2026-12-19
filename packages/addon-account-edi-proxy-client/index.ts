// Public entry point: pure ports of Odoo 20 account_edi_proxy_client behavior
// (proxy request signing and payloads, JSON-RPC response handling, proxy-user
// registration values, server-url and neutralization decisions). Implementation
// lives in lib/ and is private (packages/README.md). The HTTP transport,
// ORM writes, cron, certificate handling and views are not ported;
// docs/diff/account-edi-proxy-client.md maps every method to ported, gap or out
// of scope.

export type {
  ProxyAuthConfig,
  ProxyAuthHeadersInput,
  ProxyAuthRequest,
  ProxyAuthType,
  ProxyAuthUserInput,
} from './lib/proxy-auth';
export {
  buildProxyAuthPayload,
  computeProxyAuthConfig,
  computeProxyAuthHeaders,
  signRequestWithToken,
} from './lib/proxy-auth';

export { decodeRefreshToken } from './lib/proxy-base64';

export {
  AccountEdiProxyError,
  BLOCK_DEMO_MODE_MESSAGE,
  connectionErrorMessage,
  INVALID_SIGNATURE_MESSAGE,
  urlErrorMessage,
  urlNotFoundMessage,
} from './lib/proxy-error';

export type { ProxyRequestPayload } from './lib/proxy-request';
export { buildProxyRequestPayload, checkProxyRequestMode } from './lib/proxy-request';

export type {
  ProxyBusinessError,
  ProxyResponseOutcome,
  ProxyRpcError,
  ProxyRpcResponse,
} from './lib/proxy-response';
export { classifyResponseError, handleProxyResponse } from './lib/proxy-response';

export type {
  IapParams,
  IapParamsInput,
  ProxyRegistrationResponse,
  ProxyUserValues,
  ProxyUserValuesInput,
  RenewedToken,
} from './lib/proxy-registration';
export {
  checkProxyUserExists,
  computeIapParams,
  computePrivateKeyName,
  computeProxyUserValues,
  createUserUrl,
  DEMO_CONFIG_PARAMETER,
  DEMO_CONFIG_PARAMETER_VALUE,
  demoRegistrationResponse,
  readRenewedToken,
  registrationErrorMessage,
  renewTokenUrl,
  USER_ALREADY_EXISTS_MESSAGE,
  USER_ALREADY_EXISTS_ON_SERVER_MESSAGE,
} from './lib/proxy-registration';

export type { EdiMode, ProxyUrls, ProxyUserLike } from './lib/proxy-user';
export {
  DEFAULT_PROXY_TIMEOUT_SECONDS,
  EDI_MODES,
  filterProxyUsers,
  getProxyIdentification,
  getProxyUrls,
  getServerUrl,
} from './lib/proxy-user';

export type { NeutralizedEdiMode } from './lib/neutralize';
export {
  DEMO_NEUTRALIZED_PROXY_TYPES,
  neutralizeEdiMode,
  UNTOUCHED_NEUTRALIZED_PROXY_TYPES,
} from './lib/neutralize';
