import { describe, expect, test } from 'bun:test';

import {
  PdpResponseRecord,
  getTaxExtractState,
  getLifecycleState,
  getLifecycleResidual,
  taxExtractImportDecision,
  outgoingResponseImportDecision,
  isIncomingResponseProcessable,
  getIncomingResponseFailureMessage,
} from '../index';

const response = (values: Partial<PdpResponseRecord> & { id: number }): PdpResponseRecord => ({
  flowNumber: '2',
  responseCode: null,
  peppolState: 'done',
  ...values,
});

describe('tax extract and lifecycle states (account_move.py:255-284)', () => {
  const taxBase = {
    peppolMessageUuid: 'uuid',
    pdpIsSent: true,
    partnerRoutingScheme: '0225',
  };

  test('tax extract state', () => {
    expect(getTaxExtractState({ ...taxBase, responses: [], peppolMessageUuid: null })).toBe(false);
    expect(getTaxExtractState({ ...taxBase, responses: [], pdpIsSent: false })).toBe(false);
    expect(getTaxExtractState({ ...taxBase, responses: [] })).toBe('in_progress');
    expect(getTaxExtractState({ ...taxBase, responses: [], partnerRoutingScheme: '0002' })).toBe(
      false,
    );
    const taxResponse = (code: string) => response({ id: 1, flowNumber: '1', responseCode: code });
    expect(getTaxExtractState({ ...taxBase, responses: [taxResponse('AP')] })).toBe('done');
    expect(getTaxExtractState({ ...taxBase, responses: [taxResponse('AB')] })).toBe('sent');
    expect(getTaxExtractState({ ...taxBase, responses: [taxResponse('RE')] })).toBe('error');
    expect(getTaxExtractState({ ...taxBase, responses: [taxResponse('refused')] })).toBe('error');
    expect(getTaxExtractState({ ...taxBase, responses: [taxResponse('PD')] })).toBe(false);
  });

  test('lifecycle state', () => {
    expect(
      getLifecycleState({
        peppolMessageUuid: null,
        peppolIsSent: true,
        responses: [],
        isSaleDocument: true,
      }),
    ).toBe(false);
    expect(
      getLifecycleState({
        peppolMessageUuid: 'uuid',
        peppolIsSent: false,
        responses: [],
        isSaleDocument: true,
      }),
    ).toBe(false);
    expect(
      getLifecycleState({
        peppolMessageUuid: 'uuid',
        peppolIsSent: true,
        responses: [],
        isSaleDocument: true,
      }),
    ).toBe('in_progress');
    expect(
      getLifecycleState({
        peppolMessageUuid: 'uuid',
        peppolIsSent: true,
        responses: [],
        isSaleDocument: false,
      }),
    ).toBe(false);
    const lifecycle = (code: string) => response({ id: 1, flowNumber: '6', responseCode: code });
    expect(
      getLifecycleState({
        peppolMessageUuid: 'uuid',
        peppolIsSent: true,
        responses: [lifecycle('AP')],
        isSaleDocument: true,
      }),
    ).toBe('sent');
    expect(
      getLifecycleState({
        peppolMessageUuid: 'uuid',
        peppolIsSent: true,
        responses: [lifecycle('RE')],
        isSaleDocument: true,
      }),
    ).toBe('error');
  });
});

describe('lifecycle residual (account_move.py:147-163)', () => {
  const base = {
    paidLifecycleTotalAmount: 0,
    ppfMoveState: 'sent',
    pdpIsSent: true,
    isSaleDocument: true,
    paymentState: 'paid',
    currencyName: 'EUR',
    paidAmount: 120,
    currencyRounding: 0.01,
  };

  test('the unpaid part is the residual', () => {
    expect(getLifecycleResidual(base)).toBe(120);
    expect(getLifecycleResidual({ ...base, paidLifecycleTotalAmount: 100 })).toBe(20);
  });

  test('a zero residual is normalised to zero', () => {
    expect(getLifecycleResidual({ ...base, paidLifecycleTotalAmount: 120 })).toBe(0);
    expect(getLifecycleResidual({ ...base, paidLifecycleTotalAmount: 120.004 })).toBe(0);
  });

  test('irrelevant moves have no residual', () => {
    expect(getLifecycleResidual({ ...base, currencyName: 'USD' })).toBe(0);
    expect(getLifecycleResidual({ ...base, paymentState: 'not_paid' })).toBe(0);
    expect(getLifecycleResidual({ ...base, isSaleDocument: false })).toBe(0);
    expect(getLifecycleResidual({ ...base, ppfMoveState: null, pdpIsSent: false })).toBe(0);
    // An already collected amount stays relevant to correct it.
    expect(
      getLifecycleResidual({
        ...base,
        paymentState: 'not_paid',
        ppfMoveState: null,
        pdpIsSent: false,
        paidLifecycleTotalAmount: 10,
      }),
    ).toBe(110);
  });
});

describe('response import guards (account_edi_proxy_user.py:560-678)', () => {
  test('tax extract import decision', () => {
    expect(
      taxExtractImportDecision({
        originMoveExists: false,
        currentPdpPpfState: null,
        hasError: false,
      }),
    ).toBe('skip');
    expect(
      taxExtractImportDecision({
        originMoveExists: true,
        currentPdpPpfState: 'sent',
        hasError: false,
      }),
    ).toBe('skip');
    expect(
      taxExtractImportDecision({
        originMoveExists: true,
        currentPdpPpfState: 'in_progress',
        hasError: true,
      }),
    ).toBe('error');
    expect(
      taxExtractImportDecision({
        originMoveExists: true,
        currentPdpPpfState: null,
        hasError: false,
      }),
    ).toBe('sent');
  });

  test('outgoing response import decision', () => {
    expect(
      outgoingResponseImportDecision({
        originMoveExists: false,
        responseFound: true,
        currentPdpPpfState: null,
        hasError: false,
      }),
    ).toBe('skip');
    expect(
      outgoingResponseImportDecision({
        originMoveExists: true,
        responseFound: false,
        currentPdpPpfState: null,
        hasError: false,
      }),
    ).toBe('skip');
    expect(
      outgoingResponseImportDecision({
        originMoveExists: true,
        responseFound: true,
        currentPdpPpfState: 'sent',
        hasError: false,
      }),
    ).toBe('skip');
    expect(
      outgoingResponseImportDecision({
        originMoveExists: true,
        responseFound: true,
        currentPdpPpfState: null,
        hasError: true,
      }),
    ).toBe('error');
    expect(
      outgoingResponseImportDecision({
        originMoveExists: true,
        responseFound: true,
        currentPdpPpfState: null,
        hasError: false,
      }),
    ).toBe('sent');
  });

  test('incoming response processability', () => {
    expect(
      isIncomingResponseProcessable({
        responseCodeLabel: 'Payment',
        issueDate: '2024-12-05',
        flowNumber: '2',
        refStatusCodeLabel: null,
      }),
    ).toBe(true);
    expect(
      isIncomingResponseProcessable({
        responseCodeLabel: 'Payment',
        issueDate: null,
        flowNumber: '2',
        refStatusCodeLabel: null,
      }),
    ).toBe(false);
    expect(
      isIncomingResponseProcessable({
        responseCodeLabel: null,
        issueDate: '2024-12-05',
        flowNumber: '2',
        refStatusCodeLabel: null,
      }),
    ).toBe(false);
    expect(
      isIncomingResponseProcessable({
        responseCodeLabel: 'X',
        issueDate: '2024-12-05',
        flowNumber: '6',
        refStatusCodeLabel: null,
      }),
    ).toBe(false);
    expect(
      isIncomingResponseProcessable({
        responseCodeLabel: 'X',
        issueDate: '2024-12-05',
        flowNumber: '6',
        refStatusCodeLabel: 'Y',
      }),
    ).toBe(true);
  });

  test('failure message names the referenced status when there is one', () => {
    expect(
      getIncomingResponseFailureMessage({
        originRefStatusCode: '210',
        refStatusCodeLabel: 'Refused',
        responseCodeLabel: 'Payment',
        issueDate: '2024-12-05',
      }),
    ).toBe(
      "Failed to process incoming response for status Refused with Response Code 'Payment' issued on 2024-12-05.",
    );
    expect(
      getIncomingResponseFailureMessage({
        responseCodeLabel: null,
        responseCode: 'XYZ',
        issueDate: null,
      }),
    ).toBe("Failed to process incoming response with Response Code 'XYZ' issued on None.");
  });
});
