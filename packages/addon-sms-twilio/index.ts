// Public entry point: pure ports of Odoo 20 sms_twilio behavior. Implementation
// lives in lib/ and is private (packages/README.md). ORM models, fields,
// controllers, views, assets and translations are not ported; docs/diff/
// sms_twilio.md maps every method to ported, gap or out of scope.

export type {
  ClientNotificationAction,
  CloseWindowAction,
  DisplayNotificationParams,
  NotificationType,
  WindowAction,
  WindowActionInput,
} from './lib/actions';
export { buildCloseWindowAction, buildDisplayNotification, buildWindowAction } from './lib/actions';

export type { TwilioCallbackParams, TwilioNumberRef } from './lib/sms-twilio';
export {
  buildTwilioStatusCallbackUrl,
  generateTwilioSmsCallbackSignature,
  selectTwilioFromNumber,
} from './lib/sms-twilio';

export type { SmsApiClass, SmsProvider, TwilioAccountSidErrorCode } from './lib/res-company';
export {
  assertTwilioAccountSid,
  buildManageTwilioSmsAction,
  DEFAULT_SMS_PROVIDER,
  getSmsApiProviderForCompany,
  SMS_PROVIDER_SELECTION,
  TwilioAccountSidError,
  validateTwilioAccountSid,
} from './lib/res-company';

export type { TwilioFailureType } from './lib/failure-types';
export {
  getTwilioFailureMessage,
  TWILIO_FAILURE_MESSAGES,
  TWILIO_FAILURE_TYPE_SELECTION,
} from './lib/failure-types';

export type {
  TwilioMessageJson,
  TwilioSendRequestData,
  TwilioSendRequestInput,
  TwilioSendResponse,
  TwilioSendResultValues,
} from './lib/sms-api';
export {
  buildTwilioSendRequestData,
  getTwilioSmsErrorMessage,
  mapTwilioErrorCodeToFailureType,
  planTwilioSendResult,
  TWILIO_PROVIDER_TO_SMS_FAILURE_TYPE,
  TWILIO_SMS_ERROR_MESSAGES,
  TWILIO_UNKNOWN_SEND_FAILURE,
} from './lib/sms-api';

export {
  isValidSmsUuid,
  isValidTwilioSignature,
  mapTwilioStatusToSmsState,
  resolveTwilioFailureType,
  TWILIO_CODE_TO_FAILURE_TYPE,
  TWILIO_TO_SMS_STATE,
  TWILIO_TO_SMS_STATE_ERRORS,
} from './lib/controller';

export type {
  CompanySmsProvider,
  SmsCallResult,
  SmsCallResultHookPlan,
  SmsCompanyRef,
  SmsCompanyResolutionInput,
  SmsSplitByApi,
  TrackerSidUpdate,
  TwilioSmsBatch,
  TwilioSmsRecord,
} from './lib/sms-sms';
export {
  getSmsSendBatchSize,
  planSmsCallResultHook,
  planSmsSplitByApi,
  resolveRecordCompanyId,
  resolveSmsCompanyId,
} from './lib/sms-sms';

export type { MassSmsRecordFields } from './lib/sms-composer';
export { planMassSmsRecordCompanies } from './lib/sms-composer';

export { formatTwilioNumberDisplayName } from './lib/sms-twilio-number';

export type {
  TestSmsNotificationInput,
  TwilioIncomingNumbersResponse,
  TwilioNumberImportPlan,
  TwilioNumberToCreate,
  TwilioReloadPlan,
} from './lib/twilio-account';
export {
  assertTestSmsNumber,
  planTestSmsNotification,
  planTwilioNumberImport,
  planTwilioReload,
  TEST_SMS_NUMBER_REQUIRED,
} from './lib/twilio-account';
