import { describe, expect, test } from 'bun:test';

import { getSendType, planFetchOutcome, planSendOutcome } from '../index';
import type { SendPlanInput } from '../index';

// Odoo 20 sources: l10n_ro_edi_stock/models/stock_picking.py:682-828 and
// stock_picking_batch.py:285-435.

const lastValidatedDocument = { loadId: '99', uit: 'A0099', rawXml: '<old/>' };
const uploadContent = { UIT: 'A0002', index_incarcare: 123 };

function sendInput(overrides: Partial<SendPlanInput> = {}): SendPlanInput {
  return {
    variant: 'picking',
    sendType: 'send',
    name: 'WH/OUT/00001',
    validationErrors: [],
    apiResult: { content: uploadContent },
    lastValidatedDocument,
    rawXml: '<new/>',
    ...overrides,
  };
}

const currentDocument = { loadId: '42', uit: 'A0042', rawXml: '<sent/>' };

describe('send outcome (stock_picking.py:682-772)', () => {
  test('a validation failure creates an error document without XML', () => {
    const plan = planSendOutcome(
      sendInput({ validationErrors: ['Operation type is missing.', 'Vehicle number is missing.'] }),
    );
    expect(plan.kind).toBe('validation-failed');
    expect(plan.deleteStates).toEqual([]);
    expect(plan.document).toEqual({
      state: 'stock_sending_failed',
      message: 'Operation type is missing.\nVehicle number is missing.',
    });
  });

  test('the batch deletes previous failed documents first', () => {
    const plan = planSendOutcome(
      sendInput({ variant: 'batch', validationErrors: ['Operation type is missing.'] }),
    );
    expect(plan.deleteStates).toEqual(['stock_sending_failed']);
  });

  test('an amend validation failure reuses the validated document', () => {
    const plan = planSendOutcome(
      sendInput({ sendType: 'amend', validationErrors: ['Operation type is missing.'] }),
    );
    expect(plan.document).toEqual({
      state: 'stock_sending_failed',
      message: 'Operation type is missing.',
      loadId: '99',
      uit: 'A0099',
      rawXml: '<old/>',
    });
  });

  test('an ANAF error keeps the new XML and the amend ids', () => {
    const plan = planSendOutcome(sendInput({ apiResult: { error: 'some error happened' } }));
    expect(plan.kind).toBe('api-failed');
    expect(plan.document).toEqual({
      state: 'stock_sending_failed',
      message: 'some error happened',
      rawXml: '<new/>',
    });
    const amended = planSendOutcome(
      sendInput({ sendType: 'amend', apiResult: { error: 'some error happened' } }),
    );
    expect(amended.document).toEqual({
      state: 'stock_sending_failed',
      message: 'some error happened',
      rawXml: '<new/>',
      loadId: '99',
      uit: 'A0099',
    });
  });

  test('a successful send creates the sent document and logs it', () => {
    const plan = planSendOutcome(sendInput());
    expect(plan.kind).toBe('sent');
    expect(plan.deleteStates).toEqual(['stock_sending_failed', 'stock_sent']);
    expect(plan.document).toEqual({
      state: 'stock_sent',
      loadId: '123',
      uit: 'A0002',
      rawXml: '<new/>',
    });
    expect(plan.attachmentName).toBe('etransport_WH_OUT_00001.xml');
    expect(plan.logMessage).toBe(
      'Generated eTransport XML (UIT: A0002) was sent to the authority.',
    );
  });

  test('an amended send keeps the validated UIT', () => {
    const picking = planSendOutcome(sendInput({ sendType: 'amend' }));
    expect(picking.document.uit).toBe('A0099');
    expect(picking.document.rawXml).toBe('<new/>');

    const batch = planSendOutcome(sendInput({ variant: 'batch', sendType: 'amend' }));
    expect(batch.document.uit).toBe('A0099');
    expect(batch.document.rawXml).toBe('<old/>');
  });

  test('amending without a validated document fails', () => {
    expect(() =>
      planSendOutcome(sendInput({ sendType: 'amend', lastValidatedDocument: null })),
    ).toThrow('No validated document to amend.');
  });

  test('the send type comes from the context with a send default', () => {
    expect(getSendType()).toBe('send');
    expect(getSendType(null)).toBe('send');
    expect(getSendType('amend')).toBe('amend');
  });
});

describe('fetch outcome (stock_picking.py:774-828)', () => {
  test('fetch validation errors create an error document', () => {
    const picking = planFetchOutcome({
      variant: 'picking',
      fetchErrors: ['This document has already been successfully sent to anaf.'],
      currentDocument,
    });
    expect(picking).toMatchObject({
      kind: 'failed',
      deleteStates: [],
      document: {
        state: 'stock_sending_failed',
        message: 'This document has already been successfully sent to anaf.',
        loadId: '42',
        uit: 'A0042',
        rawXml: '<sent/>',
      },
    });

    const batch = planFetchOutcome({
      variant: 'batch',
      fetchErrors: ['This document has already been successfully sent to anaf.'],
      currentDocument,
    });
    expect(batch).toMatchObject({ deleteStates: ['stock_sending_failed'] });
  });

  test('an ANAF error creates an error document', () => {
    const plan = planFetchOutcome({
      variant: 'picking',
      fetchErrors: [],
      currentDocument,
      apiResult: { error: 'ANAF is down' },
    });
    expect(plan).toMatchObject({ kind: 'failed', document: { message: 'ANAF is down' } });
  });

  test('ok validates and deletes the previous documents', () => {
    const plan = planFetchOutcome({
      variant: 'picking',
      fetchErrors: [],
      currentDocument,
      apiResult: { content: { stare: 'ok' } },
    });
    expect(plan).toMatchObject({
      kind: 'validated',
      deleteStates: ['stock_sent', 'stock_sending_failed'],
      document: { state: 'stock_validated' },
    });
  });

  test('in prelucrare stays sent', () => {
    const plan = planFetchOutcome({
      variant: 'batch',
      fetchErrors: [],
      currentDocument,
      apiResult: { content: { stare: 'in prelucrare' } },
    });
    expect(plan).toMatchObject({ kind: 'still-processing', document: { state: 'stock_sent' } });
  });

  test('a system XML error fails with the fixed message', () => {
    const plan = planFetchOutcome({
      variant: 'picking',
      fetchErrors: [],
      currentDocument,
      apiResult: { content: { stare: 'XML cu erori nepreluat de sistem' } },
    });
    expect(plan).toMatchObject({ kind: 'failed', document: { message: 'XML contains errors.' } });
  });

  test('an unknown state is only reported', () => {
    const plan = planFetchOutcome({
      variant: 'picking',
      fetchErrors: [],
      currentDocument,
      apiResult: { content: { stare: 'ceva nou' } },
    });
    expect(plan.kind).toBe('unhandled');
    expect(plan).toMatchObject({
      state: 'ceva nou',
      message: 'Unhandled eTransport document state: ceva nou',
    });
  });
});
