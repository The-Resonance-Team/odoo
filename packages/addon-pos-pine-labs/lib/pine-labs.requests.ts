import {
  PINE_LABS_INR_ONLY_ERROR,
  PineLabsPaymentMethodConfig,
  PineLabsMakePaymentData,
  PineLabsFetchStatusData,
  PineLabsCancelData,
  buildPineLabsRequest,
} from './pine-labs';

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
