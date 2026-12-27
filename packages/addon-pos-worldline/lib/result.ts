import type { WorldlinePaymentResult, WorldlineStatusResult } from './types';

type JsonObject = Record<string, unknown>;

function asObject(value: unknown): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : {};
}

export function getWorldlineErrorMessage(response: unknown, currencyName: string): string | false {
  const r = asObject(response);
  const reason = r['ResponseReason'];
  if (!reason) {
    return false;
  }
  const additional = r['AdditionalResponseInformation'];
  const errorMessages: Record<string, string> = {
    'WPI_ERR_COND_USER_TIMEOUT:EFT_E_CARDHOLDER_TIMEOUT':
      'Transaction timed out on the terminal. Please try again.',
    'WPI_ERR_COND_USER_CANCEL:EFT_E_CARDHOLDER_ABORT':
      'Transaction was cancelled on the terminal. Please try again.',
    'WPI_ERR_COND_GENERIC:CECR_ERROR_TRX_D_CARD_UNKNOWN':
      'Transaction failed on the terminal. Please try again.',
    'WPI_ERR_COND_BUSY:Busy, another request already running':
      'The terminal is currently busy with a different transaction. Please try again later.',
    'WPI_ERR_COND_INVALID_CURRENCY:EP2_E_CURR_NOT_INITIALIZED': `The currency ${currencyName} is not supported by the terminal. Contact Worldline to activate it.`,
    'WPI_ERR_COND_INVALID_AMOUNT:EFT_E_INPUT_INVALID_AMOUNT':
      'The transaction was initiated with a wrong amount. Please try again.',
    'WPI_ERR_COND_TRANSACTION_TIMEOUT:Operation timed out':
      'The transaction did not start on the terminal in time. Please make sure the terminal is turned on and connected to the internet, then try again.',
  };
  return (
    (typeof additional === 'string' ? errorMessages[additional] : undefined) ??
    'An error has occured during transaction handling, please try again.'
  );
}

export function getAuthorisationResult(paymentResponse: unknown): JsonObject {
  const pr = asObject(paymentResponse);
  const retailer = asObject(pr['RetailerPaymentResult']);
  const tx = asObject(retailer['TransactionResponse']);
  return asObject(tx['AuthorisationResult']);
}

export function isWorldlineApproved(response: unknown, paymentResponse: unknown): boolean {
  const r = asObject(response);
  const auth = getAuthorisationResult(paymentResponse);
  const responseToAuth = asObject(auth['ResponseToAuthorisation']);
  return r['Response'] === 'Successful' && responseToAuth['Response'] === 'Approved';
}

export function getWorldlinePaymentResult(input: {
  response: unknown;
  paymentResponse: unknown;
  environment: unknown;
  currencyName: string;
}): WorldlinePaymentResult {
  const success = isWorldlineApproved(input.response, input.paymentResponse);
  const pr = asObject(input.paymentResponse);
  const poiTx = asObject(pr['POITransactionIdentification']);
  const txRef = poiTx['TransactionReference'];
  const result: WorldlinePaymentResult = {
    transaction_id: typeof txRef === 'string' ? txRef : null,
    success,
  };
  if (success) {
    const env = asObject(input.environment);
    const card = asObject(env['Card']);
    const auth = getAuthorisationResult(input.paymentResponse);
    const maskedPan = card['MaskedPAN'];
    const cardNo = typeof maskedPan === 'string' ? maskedPan.slice(-4) || false : false;
    result.card_brand = typeof card['CardBrand'] === 'string' ? card['CardBrand'] : undefined;
    result.card_no = cardNo;
    result.payment_method_authcode =
      typeof auth['AuthorisationCode'] === 'string' ? auth['AuthorisationCode'] : undefined;
  } else {
    const error = getWorldlineErrorMessage(input.response, input.currencyName);
    if (error) {
      result.error = error;
    }
  }
  return result;
}

export function interpretTransactionStatusResult(input: {
  result: unknown;
  exchangeId: string;
  currencyName: string;
}): WorldlineStatusResult {
  const root = asObject(input.result);
  if (typeof root['error'] === 'string') {
    return { status: 'pending', error: root['error'] };
  }
  const data = asObject(root['data']);
  const statusRespWrapper = asObject(data['SaleToPOIMessageStatusResponse']);
  const statusResponse = asObject(statusRespWrapper['StatusResponse']);
  const statusData = asObject(statusResponse['MessageStatusResponseData']);
  const repeatedPaymentResponse = statusData['RepeatedPaymentResponse'];
  const transactionResponse = statusData['TransactionResponse'];

  if (
    !repeatedPaymentResponse ||
    typeof repeatedPaymentResponse !== 'object' ||
    Array.isArray(repeatedPaymentResponse)
  ) {
    return { status: 'pending' };
  }

  return {
    status: 'done',
    exchange_id: input.exchangeId,
    ...getWorldlinePaymentResult({
      response: transactionResponse,
      paymentResponse: repeatedPaymentResponse,
      environment: statusResponse['Environment'],
      currencyName: input.currencyName,
    }),
  };
}
