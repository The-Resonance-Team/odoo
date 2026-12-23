/**
 * Public entry point: the pure POS QR payment behavior exercised by Odoo 20's
 * l10n_test_pos_qr_payment test addon. Implementation is private under lib/
 * (packages/README.md); docs/diff/l10n-test-pos-qr-payment.md maps every method
 * to ported, gap or out of scope.
 */
export { PosQrError } from './lib/errors';
export type { PosQrErrorCode } from './lib/errors';

export type { PosQrBank, PosQrCurrency, PosQrPartner } from './lib/types';
export { SEPA_COUNTRY_CODES } from './lib/sepa-zone';

export {
  buildPosQrCodeValue,
  posQrCheckError,
  posQrEligibilityError,
  qrGenerationErrorMessage,
  qrMethodName,
} from './lib/qr-value';
export type { PosQrBuildInput, PosQrValueInput, PosQrValueResult } from './lib/qr-value';

export {
  checkPosPaymentMethod,
  defaultQrValue,
  posQrCodeValue,
  posQrMethod,
  posQrPaymentMethodValues,
} from './lib/payment-method';
export type {
  PosPaymentMethodCheckInput,
  PosQrCodeValueRequest,
  PosQrCountry,
  PosQrMethod,
  PosQrPaymentMethodValues,
} from './lib/payment-method';

export { POS_QR_SCENARIOS } from './lib/scenarios';
export type { PosQrScenario } from './lib/scenarios';
