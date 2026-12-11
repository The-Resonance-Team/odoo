// Public entry point: pure ports of Odoo 20 IAP account, service and service
// pack behavior. Implementation lives in lib/ and is private
// (packages/README.md). ORM wiring, HTTP, cursors, commits, views and DML are
// not ported; docs/diff/iap.md maps every method to ported, unknown or out of
// scope.

export type { DomainLeaf, OdooDomain } from './lib/iap-common';
export { formatPythonFloat, formatPythonInteger, pythonRound, tokensMatch } from './lib/iap-common';

export type {
  IapAccountInfoValues,
  IapBalanceInput,
  IapConfigAccountUrlInput,
  IapCreditInput,
  IapServerAccountInformation,
  IapWarningUser,
} from './lib/iap-account';
export {
  DEFAULT_IAP_ENDPOINT,
  IAP_TOKEN_INVALID_MESSAGE,
  NO_SERVICE_MESSAGE,
  ROTATE_TOKEN_BUSY_MESSAGE,
  ROTATE_TOKEN_UNEXPECTED_MESSAGE,
  TEST_CREDITS_URL,
  WARNING_THRESHOLD_NEGATIVE_MESSAGE,
  computeAccountDomain,
  computeAccountInfo,
  computeBalance,
  computeConfigAccountUrl,
  computeCreatedAccountName,
  computeIsBalanceBelowWarningThreshold,
  computeNeutralizedAccountToken,
  hashIapToken,
  isCreditsUrlTestMode,
  resolveCredit,
  selectIapAccount,
  validateWarningAlerts,
  warningRecipientsWithoutEmailMessage,
} from './lib/iap-account';

export type {
  IapAccountInformationParams,
  IapAccountServiceRef,
  IapRotateTokenResponse,
  IapWarningAlertPayload,
  IapWarningEmail,
  IapWarningRecipient,
} from './lib/iap-account-sync';
export {
  checkRotateTokenResponse,
  computeAccountInformationParams,
  computeWarningAlertPayload,
  matchAccountsByToken,
  shouldUpdateWarningAlerts,
} from './lib/iap-account-sync';

export type {
  IapServiceInformation,
  IapServiceInformationValues,
  IapServicePackDisplayInput,
  IapServicePackInformation,
  IapServicePackValues,
} from './lib/iap-service';
export {
  SERVICE_PACK_IDENTIFIER_UNIQUE_MESSAGE,
  SERVICE_TECHNICAL_NAME_UNIQUE_MESSAGE,
  checkServicePackIdentifierUnique,
  checkTechnicalNameUnique,
  computeServiceInformationValues,
  computeServicePackDisplayName,
  computeServicePackValues,
} from './lib/iap-service';
