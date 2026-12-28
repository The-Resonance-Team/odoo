export const REQUEST_TIMEOUT_SECONDS = 10;
export const PINE_LABS_AUTO_CANCEL_DURATION_MIN = 10;

export const ALLOWED_ENDPOINTS = [
  'UploadBilledTransaction',
  'GetCloudBasedTxnStatus',
  'CancelTransactionForced',
] as const;

export type PineLabsEndpoint = (typeof ALLOWED_ENDPOINTS)[number];

export const ALLOWED_PAYMENT_MODES = ['all', 'card', 'upi'] as const;
export type PineLabsAllowedPaymentMode = (typeof ALLOWED_PAYMENT_MODES)[number];

export const ALLOWED_PAYMENT_MODES_MAPPING: Record<PineLabsAllowedPaymentMode, number> = {
  all: 0,
  card: 1,
  upi: 10,
};

export const PINE_LABS_PROD_URL =
  'https://www.plutuscloudservice.in:8201/API/CloudBasedIntegration/V1/';
export const PINE_LABS_UAT_URL =
  'https://www.plutuscloudserviceuat.in:8201/API/CloudBasedIntegration/V1/';

export const PINE_LABS_DEFAULT_ERROR =
  'The expected error code for the Pine Labs POS status request was not included in the response.';

export const PINE_LABS_CANCEL_NOTIFICATION =
  'Pine Labs POS transaction cancelled. Retry again for collecting payment.';

export const PINE_LABS_INR_ONLY_ERROR = 'This Payment Terminal is only valid for INR Currency';

export type PineLabsPaymentMethodConfig = {
  pineLabsMerchant?: string | null;
  pineLabsStore?: string | null;
  pineLabsClient?: string | null;
  pineLabsSecurityToken?: string | null;
  pineLabsAllowedPaymentMode?: PineLabsAllowedPaymentMode | string | null;
  pineLabsTestMode?: boolean | null;
};

export type PineLabsRequestBody = {
  MerchantID?: string | null;
  StoreID?: string | null;
  ClientID?: string | null;
  SecurityToken?: string | null;
  AllowedPaymentMode?: number | null;
  AutoCancelDurationInMinutes?: number;
};

export type PineLabsMakePaymentData = {
  amount: number;
  transactionNumber: string | number;
  sequenceNumber: number;
};

export type PineLabsFetchStatusData = {
  plutusTransactionReferenceID: number | string;
};

export type PineLabsCancelData = {
  amount: number;
  plutusTransactionReferenceID: number | string;
};

export type PineLabsApiResponse = Record<string, unknown>;

export type PineLabsMakePaymentResult =
  | {
      responseCode: unknown;
      status: unknown;
      plutusTransactionReferenceID: unknown;
    }
  | { error: string };

export type PineLabsFetchStatusResult =
  | {
      responseCode: unknown;
      status: unknown;
      plutusTransactionReferenceID: unknown;
      data: Record<string, unknown>;
    }
  | { error: string };

export type PineLabsCancelResult =
  | {
      responseCode: unknown;
      notification: string;
    }
  | { error: string };

export function isAllowedEndpoint(endpoint: string): endpoint is PineLabsEndpoint {
  return (ALLOWED_ENDPOINTS as readonly string[]).includes(endpoint);
}

export function assertAllowedEndpoint(endpoint: string): asserts endpoint is PineLabsEndpoint {
  if (!isAllowedEndpoint(endpoint)) {
    throw new Error(
      `Invalid endpoint: '${endpoint}'. Allowed endpoints are: ${ALLOWED_ENDPOINTS.join(',')}`,
    );
  }
}

export function resolveAllowedPaymentMode(
  mode: PineLabsPaymentMethodConfig['pineLabsAllowedPaymentMode'],
): number | null {
  if (
    typeof mode === 'string' &&
    Object.prototype.hasOwnProperty.call(ALLOWED_PAYMENT_MODES_MAPPING, mode)
  ) {
    return ALLOWED_PAYMENT_MODES_MAPPING[mode as PineLabsAllowedPaymentMode];
  }
  return null;
}

export function resolveAutoCancelDurationMinutes(configValue: number | null | undefined): number {
  if (typeof configValue === 'number' && Number.isFinite(configValue) && configValue > 0) {
    return Math.trunc(configValue);
  }
  return PINE_LABS_AUTO_CANCEL_DURATION_MIN;
}

export function pineLabsRequestBody(input: {
  paymentMode: boolean;
  paymentMethod: PineLabsPaymentMethodConfig;
  autoCancelDurationMinutes?: number | null;
}): PineLabsRequestBody {
  const requestParameters: PineLabsRequestBody = {
    MerchantID: input.paymentMethod.pineLabsMerchant,
    StoreID: input.paymentMethod.pineLabsStore,
    ClientID: input.paymentMethod.pineLabsClient,
    SecurityToken: input.paymentMethod.pineLabsSecurityToken,
  };

  if (input.paymentMode) {
    requestParameters.AllowedPaymentMode = resolveAllowedPaymentMode(
      input.paymentMethod.pineLabsAllowedPaymentMode,
    );
    requestParameters.AutoCancelDurationInMinutes = resolveAutoCancelDurationMinutes(
      input.autoCancelDurationMinutes,
    );
  }

  return requestParameters;
}

export function getPineLabsUrl(input: {
  proxyEndpoint?: string | null;
  testMode?: boolean | null;
}): string {
  if (input.proxyEndpoint) {
    return input.proxyEndpoint;
  }
  if (input.testMode) {
    return PINE_LABS_UAT_URL;
  }
  return PINE_LABS_PROD_URL;
}

export function buildPineLabsRequest(input: {
  endpoint: string;
  payload: Record<string, unknown>;
  paymentMethod: PineLabsPaymentMethodConfig;
  autoCancelDurationMinutes?: number | null;
  proxyEndpoint?: string | null;
}): { url: string; body: Record<string, unknown> } {
  assertAllowedEndpoint(input.endpoint);
  const paymentMode = input.endpoint === 'UploadBilledTransaction';
  const baseBody = pineLabsRequestBody({
    paymentMode,
    paymentMethod: input.paymentMethod,
    autoCancelDurationMinutes: input.autoCancelDurationMinutes,
  });
  // Mirrors Python's `payload |= pine_labs_request_body(...)` (dict update):
  // the base request parameters are merged into the endpoint payload.
  const body = { ...input.payload, ...baseBody };
  const url =
    getPineLabsUrl({
      proxyEndpoint: input.proxyEndpoint,
      testMode: input.paymentMethod.pineLabsTestMode,
    }) + input.endpoint;
  return { url, body };
}

function responseError(response: PineLabsApiResponse | null | undefined): string {
  const message = response?.['ResponseMessage'];
  if (typeof message === 'string' && message) {
    return message;
  }
  const errorMessage = response?.['errorMessage'];
  if (typeof errorMessage === 'string' && errorMessage) {
    return errorMessage;
  }
  if (errorMessage != null && typeof errorMessage !== 'string') {
    return String(errorMessage);
  }
  return PINE_LABS_DEFAULT_ERROR;
}

export function mapMakePaymentResponse(
  response: PineLabsApiResponse | null | undefined,
): PineLabsMakePaymentResult {
  if (response?.['ResponseCode'] === 0 && response?.['ResponseMessage'] === 'APPROVED') {
    return {
      responseCode: response['ResponseCode'],
      status: response['ResponseMessage'],
      plutusTransactionReferenceID: response['PlutusTransactionReferenceID'],
    };
  }
  return { error: responseError(response) };
}

export function mapFetchPaymentStatusResponse(
  response: PineLabsApiResponse | null | undefined,
): PineLabsFetchStatusResult {
  const code = response?.['ResponseCode'];
  if (code === 0 || code === 1001) {
    const formattedTransactionData: Record<string, unknown> = {};
    if (code === 0 && Array.isArray(response?.['TransactionData'])) {
      for (const entry of response['TransactionData'] as Array<Record<string, unknown>>) {
        const tag = entry?.['Tag'];
        if (typeof tag === 'string') {
          formattedTransactionData[tag] = entry?.['Value'];
        }
      }
    }
    return {
      responseCode: response?.['ResponseCode'],
      status: response?.['ResponseMessage'],
      plutusTransactionReferenceID: response?.['PlutusTransactionReferenceID'],
      data: formattedTransactionData,
    };
  }
  return { error: responseError(response) };
}

export function mapCancelPaymentResponse(
  response: PineLabsApiResponse | null | undefined,
): PineLabsCancelResult {
  if (response?.['ResponseCode'] === 0 && response?.['ResponseMessage'] === 'APPROVED') {
    return {
      responseCode: response['ResponseCode'],
      notification: PINE_LABS_CANCEL_NOTIFICATION,
    };
  }
  return { error: responseError(response) };
}

export function buildMakePaymentRequest(input: {
  paymentMethod: PineLabsPaymentMethodConfig;
  data: PineLabsMakePaymentData;
  autoCancelDurationMinutes?: number | null;
  proxyEndpoint?: string | null;
}): { url: string; body: Record<string, unknown> } {
  return buildPineLabsRequest({
    endpoint: 'UploadBilledTransaction',
    payload: {
      Amount: input.data.amount,
      TransactionNumber: input.data.transactionNumber,
      SequenceNumber: input.data.sequenceNumber,
    },
    paymentMethod: input.paymentMethod,
    autoCancelDurationMinutes: input.autoCancelDurationMinutes,
    proxyEndpoint: input.proxyEndpoint,
  });
}

export function buildFetchPaymentStatusRequest(input: {
  paymentMethod: PineLabsPaymentMethodConfig;
  data: PineLabsFetchStatusData;
  proxyEndpoint?: string | null;
}): { url: string; body: Record<string, unknown> } {
  return buildPineLabsRequest({
    endpoint: 'GetCloudBasedTxnStatus',
    payload: {
      PlutusTransactionReferenceID: input.data.plutusTransactionReferenceID,
    },
    paymentMethod: input.paymentMethod,
    proxyEndpoint: input.proxyEndpoint,
  });
}

export function buildCancelPaymentRequest(input: {
  paymentMethod: PineLabsPaymentMethodConfig;
  data: PineLabsCancelData;
  proxyEndpoint?: string | null;
}): { url: string; body: Record<string, unknown> } {
  return buildPineLabsRequest({
    endpoint: 'CancelTransactionForced',
    payload: {
      Amount: input.data.amount,
      PlutusTransactionReferenceID: input.data.plutusTransactionReferenceID,
      TakeToHomeScreen: true,
      ConfirmationRequired: true,
    },
    paymentMethod: input.paymentMethod,
    proxyEndpoint: input.proxyEndpoint,
  });
}

export type PineLabsTerminalRecord = {
  paymentProvider?: string | null;
  companyCurrencyName?: string | null;
};

export function isPineLabsInrCurrencyAllowed(record: PineLabsTerminalRecord): boolean {
  if (record.paymentProvider !== 'pine_labs') {
    return true;
  }
  return record.companyCurrencyName === 'INR';
}

export function checkPineLabsTerminal(records: PineLabsTerminalRecord[]): string | null {
  const invalid = records.some((record) => !isPineLabsInrCurrencyAllowed(record));
  return invalid ? PINE_LABS_INR_ONLY_ERROR : null;
}

export function pineLabsProviderSelection<T extends string>(
  providers: readonly T[],
): readonly (T | 'pine_labs')[] {
  return [...providers, 'pine_labs'];
}
