import { describe, expect, test } from 'bun:test';
import {
  bizkaiaResponseHeaderErrors,
  processPostResponseArGi,
  processPostResponseBi,
} from '@odoo/addon-l10n-es-edi-tbai';

// Expected values transcribed from the response XMLs under
// odoo-old/addons/l10n_es_edi_tbai/tests/response_xmls.
describe('processPostResponseArGi (l10n_es_edi_tbai_document.py:247-260)', () => {
  test('Estado 00 is a success and every validation is reported', () => {
    const result = processPostResponseArGi({
      response: {
        estado: '00',
        validations: [
          {
            code: '1234',
            description: 'Explanation in Spanish',
            descriptionEu: 'Explanation in Basque',
          },
        ],
      },
    });
    expect(result).toEqual({ success: true, messages: ['1234: Explanation in Spanish'] });
  });

  test('Estado 01 is a failure', () => {
    const result = processPostResponseArGi({
      response: {
        estado: '01',
        validations: [
          { code: '002', description: 'Error in Spanish.', descriptionEu: 'Error in Basque.' },
        ],
      },
    });
    expect(result).toEqual({ success: false, messages: ['002: Error in Spanish.'] });
  });

  test('the Basque description is used for eu_ES', () => {
    const result = processPostResponseArGi({
      response: {
        estado: '01',
        validations: [
          { code: '002', description: 'Error in Spanish.', descriptionEu: 'Error in Basque.' },
        ],
      },
      isBasque: true,
    });
    expect(result.messages).toEqual(['002: Error in Basque.']);
  });

  test('codes 005 and 019 mean already received, so they succeed', () => {
    for (const code of ['005', '019']) {
      const result = processPostResponseArGi({
        response: {
          estado: '01',
          validations: [{ code, description: 'Already received', descriptionEu: 'Bai' }],
        },
      });
      expect(result.success).toBe(true);
    }
  });

  test('a non-numeric Estado or a missing description raises like Odoo', () => {
    expect(() =>
      processPostResponseArGi({ response: { estado: 'abc', validations: [] } }),
    ).toThrow();
    expect(() =>
      processPostResponseArGi({
        response: {
          estado: '00',
          validations: [
            { code: '1', description: undefined as unknown as string, descriptionEu: 'x' },
          ],
        },
      }),
    ).toThrow();
  });
});

describe('processPostResponseBi (l10n_es_edi_tbai_document.py:319-341)', () => {
  test('EstadoRegistro Correcto is a success without messages', () => {
    expect(processPostResponseBi({ response: { estadoRegistro: 'Correcto' } })).toEqual({
      success: true,
      messages: [],
    });
  });

  test('an error carries its code and Spanish description', () => {
    expect(
      processPostResponseBi({
        response: {
          estadoRegistro: 'Incorrecto',
          errorCode: 'B4_2000001',
          errorDescriptionEs: 'Error description in Spanish.',
          errorDescriptionEu: 'Error description in Basque.',
        },
      }),
    ).toEqual({ success: false, messages: ['B4_2000001: Error description in Spanish.'] });
  });

  test('the Basque description is used for eu_ES', () => {
    const result = processPostResponseBi({
      response: {
        estadoRegistro: 'Incorrecto',
        errorCode: 'B4_2000001',
        errorDescriptionEs: 'Error description in Spanish.',
        errorDescriptionEu: 'Error description in Basque.',
      },
      isBasque: true,
    });
    expect(result.messages).toEqual(['B4_2000001: Error description in Basque.']);
  });

  test('B4_2000003 means already received and counts as a success', () => {
    const result = processPostResponseBi({
      response: {
        estadoRegistro: 'Incorrecto',
        errorCode: 'B4_2000003',
        errorDescriptionEs: 'Already received.',
      },
    });
    expect(result.success).toBe(true);
    expect(result.messages).toEqual(['B4_2000003: Already received.']);
  });

  test('a missing description is an empty string', () => {
    expect(
      processPostResponseBi({
        response: { estadoRegistro: 'Incorrecto', errorCode: 'B4_2000001' },
      }).messages,
    ).toEqual(['B4_2000001: ']);
  });

  test('a null response is a failure without messages', () => {
    expect(processPostResponseBi({ response: null })).toEqual({ success: false, messages: [] });
  });
});

describe('bizkaiaResponseHeaderErrors (l10n_es_edi_tbai_document.py:224-230)', () => {
  test('a Correcto header has no errors', () => {
    expect(
      bizkaiaResponseHeaderErrors({
        tipoRespuesta: 'Correcto',
        codigoRespuesta: '',
        mensajeRespuesta: '',
      }),
    ).toEqual([]);
  });

  test('a non-Correcto header adds code and message', () => {
    expect(
      bizkaiaResponseHeaderErrors({
        tipoRespuesta: 'Incorrecto',
        codigoRespuesta: 'B4_1000002',
        mensajeRespuesta: 'An error msg.',
      }),
    ).toEqual(['B4_1000002: An error msg.']);
  });
});
