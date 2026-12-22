import { describe, expect, test } from 'bun:test';

import {
  AEAT_ERROR_TITLE,
  GENERIC_ERROR_TITLE,
  RECORD_NOT_FOUND_ERROR,
  batchDict,
  batchSendCheck,
  hasBatchIncident,
  nextBatchTime,
  parseRegistrationResponse,
  resolveDocumentResponse,
  shouldCancelMoveAfterSending,
} from '../index';
import type { AeatRegistrationResponse } from '../index';
import acceptedCancellation from './fixtures/batch_single_accepted_cancellation.json';
import acceptedRegistration from './fixtures/batch_single_accepted_registration.json';
import duplicateResponse from './fixtures/batch_single_duplicate_original_registered_with_errors.json';
import registeredWithErrors from './fixtures/batch_single_registered_with_errors_registration.json';
import rejectedResponse from './fixtures/batch_single_rejected_registration.json';

// Responses are the AEAT responses of the Odoo tests, as plain JSON instead of zeep proxies.

const parse = (response: unknown) =>
  parseRegistrationResponse(response as AeatRegistrationResponse);

describe('parseRegistrationResponse (verifactu_document.py:1073-1145)', () => {
  test('an accepted registration', () => {
    expect(parse(acceptedRegistration)).toEqual({
      responseCsv: 'A-YDSW8NLFLANWPM',
      waitingTimeSeconds: 60,
      recordInfo: {
        "('A39200019', 'INV/2019/00026')": {
          state: 'accepted',
          cancellation: false,
          errors: [],
          duplicate: null,
        },
      },
    });
  });

  test('an accepted cancellation flags the operation', () => {
    const parsed = parse(acceptedCancellation);
    expect(parsed.responseCsv).toBe('A-JJ2XWTUCTVV3TQ');
    expect(parsed.recordInfo["('A39200019', 'INV/2019/00026')"]?.cancellation).toBe(true);
  });

  test('a rejected registration keeps the AEAT error', () => {
    const parsed = parse(rejectedResponse);
    expect(parsed.responseCsv).toBeNull();
    expect(parsed.recordInfo["('A39200019', 'INV/2019/00006')"]).toEqual({
      state: 'rejected',
      cancellation: false,
      errors: ['[1244] El campo FechaHoraHusoGenRegistro tiene un formato incorrecto.'],
      duplicate: null,
    });
  });

  test('a registration with errors maps AceptadoConErrores', () => {
    const parsed = parse(registeredWithErrors);
    expect(parsed.recordInfo["('A39200019', 'INV/2019/00007')"]?.state).toBe(
      'registered_with_errors',
    );
    expect(parsed.recordInfo["('A39200019', 'INV/2019/00007')"]?.errors[0]).toStartWith('[2005] ');
  });

  test('a duplicate keeps the state of the original record', () => {
    const info = parse(duplicateResponse).recordInfo["('A39200019', 'INV/2019/00006')"];
    expect(info?.state).toBe('rejected');
    expect(info?.errors).toEqual(['[3000] Registro de facturación duplicado.']);
    expect(info?.duplicate).toEqual({
      state: 'registered_with_errors',
      errors: [
        '[2005] El campo ImporteTotal tiene un valor incorrecto para el valor de los campos BaseImponibleOimporteNoSujeto, CuotaRepercutida y CuotaRecargoEquivalencia suministrados.',
      ],
    });
  });

  test('an unknown state code raises like Odoo', () => {
    expect(() =>
      parse({
        TiempoEsperaEnvio: '60',
        RespuestaLinea: [
          { IDFactura: { IDEmisorFactura: 'A', NumSerieFactura: 'B' }, EstadoRegistro: 'Raro' },
        ],
      }),
    ).toThrow('Unknown AEAT registration state: Raro');
  });
});

describe('resolveDocumentResponse (verifactu_document.py:1180-1245)', () => {
  const parsedAccepted = parse(acceptedRegistration);
  const parsedRejected = parse(rejectedResponse);
  const parsedDuplicate = parse(duplicateResponse);

  test('an accepted record writes its state and CSV without errors', () => {
    expect(
      resolveDocumentResponse({
        documentType: 'submission',
        state: null,
        errors: null,
        recordKey: "('A39200019', 'INV/2019/00026')",
        parsed: parsedAccepted,
      }),
    ).toEqual({ errors: null, state: 'accepted', responseCsv: 'A-YDSW8NLFLANWPM' });
  });

  test('a rejected record keeps its AEAT error with the AEAT title', () => {
    expect(
      resolveDocumentResponse({
        documentType: 'submission',
        state: null,
        errors: null,
        recordKey: "('A39200019', 'INV/2019/00006')",
        parsed: parsedRejected,
      }),
    ).toEqual({
      errors: {
        title: AEAT_ERROR_TITLE,
        messages: ['[1244] El campo FechaHoraHusoGenRegistro tiene un formato incorrecto.'],
      },
      state: 'rejected',
    });
  });

  test('a duplicate only replaces the state after a read timeout', () => {
    const timeoutPlan = resolveDocumentResponse({
      documentType: 'submission',
      state: null,
      errors: 'errors html with [Read-Timeout] inside',
      recordKey: "('A39200019', 'INV/2019/00006')",
      parsed: parsedDuplicate,
    });
    expect(timeoutPlan.state).toBe('registered_with_errors');

    const noTimeoutPlan = resolveDocumentResponse({
      documentType: 'submission',
      state: null,
      errors: 'some other error',
      recordKey: "('A39200019', 'INV/2019/00006')",
      parsed: parsedDuplicate,
    });
    expect(noTimeoutPlan.state).toBe('rejected');
  });

  test('a cancellation duplicate accepts the cancellation after a timeout', () => {
    const parsedCancelledDuplicate = parse({
      TiempoEsperaEnvio: '60',
      RespuestaLinea: [
        {
          IDFactura: { IDEmisorFactura: 'A39200019', NumSerieFactura: 'INV/2019/00026' },
          Operacion: { TipoOperacion: 'Anulacion' },
          EstadoRegistro: 'Incorrecto',
          CodigoErrorRegistro: '3000',
          DescripcionErrorRegistro: 'Registro de facturación duplicado.',
          RegistroDuplicado: {
            EstadoRegistroDuplicado: 'Anulada',
            CodigoErrorRegistro: null,
            DescripcionErrorRegistro: null,
          },
        },
      ],
    });
    const plan = resolveDocumentResponse({
      documentType: 'cancellation',
      state: null,
      errors: '[Read-Timeout] x',
      recordKey: "('A39200019', 'INV/2019/00026')",
      parsed: parsedCancelledDuplicate,
    });
    // The duplicate says the original was cancelled, so the cancellation counts as accepted.
    expect(plan.state).toBe('accepted');
  });

  test('a record missing from the response gets the not-found error', () => {
    const plan = resolveDocumentResponse({
      documentType: 'submission',
      state: null,
      errors: null,
      recordKey: "('A39200019', 'INV/2019/00500')",
      parsed: parsedAccepted,
    });
    expect(plan.errors).toEqual({ title: GENERIC_ERROR_TITLE, messages: [RECORD_NOT_FOUND_ERROR] });
    expect(plan.state).toBeUndefined();
    expect(plan.responseCsv).toBe('A-YDSW8NLFLANWPM');
  });

  test('a batch failure applies to every document', () => {
    const plan = resolveDocumentResponse({
      documentType: 'submission',
      state: null,
      errors: null,
      recordKey: 'whatever',
      parsed: parsedAccepted,
      batchFailure: {
        errors: [
          'The document could not be sent; the access was denied due to a problem with the certificate.',
        ],
        state: null,
      },
    });
    expect(plan.errors).toEqual({
      title: GENERIC_ERROR_TITLE,
      messages: [
        'The document could not be sent; the access was denied due to a problem with the certificate.',
      ],
    });
    expect(plan.state).toBeUndefined();
  });
});

describe('batch checks and helpers (verifactu_document.py:1165-1277)', () => {
  test('batchSendCheck reports the NIF, certificate and waiting problems', () => {
    expect(
      batchSendCheck({
        companyNif: 'A39200019',
        hasCertificate: true,
        documentsCount: 2,
        waitingCount: 2,
      }),
    ).toEqual([]);
    expect(
      batchSendCheck({
        companyNif: 'A3920001',
        hasCertificate: false,
        documentsCount: 2,
        waitingCount: 1,
      }),
    ).toEqual([
      "The NIF 'A3920001' of the company is not exactly 9 characters long.",
      'There is no certificate configured for Veri*Factu on the company.',
      'Some of the documents can not be sent. They were sent already or could not be generated correctly.',
    ]);
  });

  test('hasBatchIncident flags a document created more than 240s after now', () => {
    const now = new Date('2024-12-05T00:00:00Z');
    expect(hasBatchIncident({ documentCreateDates: [new Date('2024-12-05T00:03:59Z')], now })).toBe(
      false,
    );
    expect(hasBatchIncident({ documentCreateDates: [new Date('2024-12-05T00:04:01Z')], now })).toBe(
      true,
    );
  });

  test('batchDict uses the emisor values for self-billing and the incident flag', () => {
    expect(
      batchDict({
        documentDictList: [{ RegistroAlta: { IDFactura: {} } }],
        companyValues: { NombreRazon: 'company', NIF: 'A39200019' },
        incident: true,
      }),
    ).toEqual({
      Cabecera: {
        ObligadoEmision: { NombreRazon: 'company', NIF: 'A39200019' },
        RemisionVoluntaria: { Incidencia: 'S' },
      },
      RegistroFactura: [{ RegistroAlta: { IDFactura: {} } }],
    });
    expect(
      batchDict({
        documentDictList: [],
        companyValues: { NombreRazon: 'company', NIF: 'A39200019' },
        emisorValues: { NombreRazon: 'vendor', NIF: 'F35999705' },
      }).Cabecera.ObligadoEmision,
    ).toEqual({ NombreRazon: 'vendor', NIF: 'F35999705' });
  });

  test('nextBatchTime adds the waiting time to now', () => {
    expect(
      nextBatchTime({ now: new Date('2024-12-05T00:00:00Z'), waitingTimeSeconds: 60 }),
    ).toEqual(new Date('2024-12-05T00:01:00Z'));
    expect(
      nextBatchTime({ now: new Date('2024-12-05T00:00:00Z'), waitingTimeSeconds: null }),
    ).toBeNull();
  });

  test('shouldCancelMoveAfterSending only cancels a Veri*Factu cancelled move not already cancelled', () => {
    expect(
      shouldCancelMoveAfterSending({ moveVerifactuState: 'cancelled', moveState: 'posted' }),
    ).toBe(true);
    expect(
      shouldCancelMoveAfterSending({ moveVerifactuState: 'cancelled', moveState: 'cancel' }),
    ).toBe(false);
    expect(
      shouldCancelMoveAfterSending({ moveVerifactuState: 'accepted', moveState: 'posted' }),
    ).toBe(false);
  });
});
