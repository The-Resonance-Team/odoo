import { describe, expect, test } from 'bun:test';

import {
  AEAT_BASE_URL,
  AEAT_TEST_BASE_URL,
  BIZKAIA_BASE_URL,
  BIZKAIA_TEST_BASE_URL,
  GIPUZKOA_BASE_URL,
  GIPUZKOA_TEST_BASE_URL,
  NAVARRA_ADDRESS,
  NAVARRA_BASE_URL,
  NAVARRA_TEST_ADDRESS,
  agencyAddress,
  agencyConnection,
  attachmentName,
  communicationType,
  htmlEscape,
  processSiiResponse,
  webServiceHeader,
} from '../index';
import type { SiiResponse, SiiResponseDocument } from '../index';

describe('web service header', () => {
  test('strips a leading ES from the company VAT', () => {
    expect(webServiceHeader({ name: 'Company', vat: 'ES59962470K' }, 'A0')).toEqual({
      IDVersionSii: '1.1',
      Titular: { NombreRazon: 'Company', NIF: '59962470K' },
      TipoComunicacion: 'A0',
    });
  });

  test('keeps a non-ES VAT and tolerates an empty company', () => {
    expect(webServiceHeader({ name: 'Company', vat: 'FR123' }, 'A1').Titular.NIF).toBe('FR123');
    expect(webServiceHeader({ name: '', vat: null }, 'A0')).toEqual({
      IDVersionSii: '1.1',
      Titular: { NombreRazon: '', NIF: null },
      TipoComunicacion: 'A0',
    });
    expect(
      webServiceHeader({ name: 'x'.repeat(130), vat: null }, 'A0').Titular.NombreRazon,
    ).toHaveLength(120);
  });

  test('communication type is A1 only when a CSV exists and it is not a cancellation', () => {
    expect(communicationType(true, false)).toBe('A1');
    expect(communicationType(true, true)).toBe('A0');
    expect(communicationType(false, false)).toBe('A0');
  });

  test('attachment name replaces slashes', () => {
    expect(attachmentName('INV/2019/00001', 42)).toBe('sii_INV_2019_00001_42.json');
  });
});

describe('agency endpoints', () => {
  test('AEAT sale and purchase', () => {
    expect(agencyConnection('aeat', true)).toEqual({
      url: `${AEAT_BASE_URL}/SuministroFactEmitidas.wsdl`,
      testUrl: `${AEAT_TEST_BASE_URL}/fe/SiiFactFEV1SOAP`,
    });
    expect(agencyConnection('aeat', false)).toEqual({
      url: `${AEAT_BASE_URL}/SuministroFactRecibidas.wsdl`,
      testUrl: `${AEAT_TEST_BASE_URL}/fr/SiiFactFRV1SOAP`,
    });
  });

  test('Basque agencies', () => {
    expect(agencyConnection('bizkaia', true)?.url).toBe(
      `${BIZKAIA_BASE_URL}/SuministroFactEmitidas.wsdl`,
    );
    expect(agencyConnection('bizkaia', false)?.testUrl).toBe(
      `${BIZKAIA_TEST_BASE_URL}/fr/SiiFactFRV1SOAP`,
    );
    expect(agencyConnection('gipuzkoa', true)?.url).toBe(
      `${GIPUZKOA_BASE_URL}/SuministroFactEmitidas.wsdl`,
    );
    expect(agencyConnection('gipuzkoa', false)?.testUrl).toBe(
      `${GIPUZKOA_TEST_BASE_URL}/fr/SiiFactFRV1SOAP`,
    );
  });

  test('Navarra overrides the addresses and flags the custom namespaces', () => {
    expect(agencyConnection('navarra', true)).toEqual({
      url: `${NAVARRA_BASE_URL}/SuministroFactEmitidas.wsdl`,
      address: NAVARRA_ADDRESS,
      testUrl: NAVARRA_TEST_ADDRESS,
      customNavarra: true,
    });
  });

  test('no agency has no connection', () => {
    expect(agencyConnection(null, true)).toBeNull();
  });

  test('the address follows the test environment', () => {
    const connection = agencyConnection('navarra', true)!;
    expect(agencyAddress(connection, true)).toBe(NAVARRA_TEST_ADDRESS);
    expect(agencyAddress(connection, false)).toBe(NAVARRA_ADDRESS);
    expect(agencyAddress(agencyConnection('aeat', true)!, true)).toBe(
      `${AEAT_TEST_BASE_URL}/fe/SiiFactFEV1SOAP`,
    );
    expect(agencyAddress(agencyConnection('aeat', true)!, false)).toBeUndefined();
  });
});

const document = (overrides: Partial<SiiResponseDocument> = {}): SiiResponseDocument => ({
  id: 1,
  invoiceName: 'INV/2019/00001',
  invoiceRef: 'sup0001',
  state: 'to_send',
  isSale: true,
  partnerNif: 'F35999705',
  moveCsv: null,
  ...overrides,
});

const response = (overrides: Partial<SiiResponse> = {}): SiiResponse => ({
  state: 'Incorrecto',
  csv: 'DOC-CSV',
  lines: [],
  ...overrides,
});

describe('processSiiResponse', () => {
  test('a Correcto submission accepts every document', () => {
    const result = processSiiResponse(response({ state: 'Correcto' }), [
      document(),
      document({ id: 2 }),
    ]);
    expect(result.get(1)).toEqual({ success: true, csv: 'DOC-CSV', responseMessage: 'Correcto' });
    expect(result.get(2)?.success).toBe(true);
  });

  test('a correct line keeps its own CSV', () => {
    const result = processSiiResponse(
      response({
        lines: [{ invoiceNumber: 'INV/2019/00001', state: 'Correcto', csv: 'LINE-CSV' }],
      }),
      [document()],
    );
    expect(result.get(1)).toEqual({ success: true, csv: 'LINE-CSV', responseMessage: 'Correcto' });
  });

  test('accepted with errors escapes the description', () => {
    const result = processSiiResponse(
      response({
        lines: [
          {
            invoiceNumber: 'INV/2019/00001',
            state: 'AceptadoConErrores',
            errorDescription: '<b>bad & worse</b>',
          },
        ],
      }),
      [document()],
    );
    expect(result.get(1)).toEqual({
      success: true,
      csv: 'DOC-CSV',
      acceptedWithErrors: true,
      responseMessage: 'Accepted with errors: &lt;b&gt;bad &amp; worse&lt;/b&gt;',
    });
    expect(htmlEscape(`<>&'"`)).toBe('&lt;&gt;&amp;&#39;&#34;');
  });

  test('a duplicated registration is a success', () => {
    const result = processSiiResponse(
      response({
        lines: [
          {
            invoiceNumber: 'INV/2019/00001',
            state: 'Incorrecto',
            duplicateState: 'Correcta',
            csv: 'DUP-CSV',
          },
        ],
      }),
      [document()],
    );
    expect(result.get(1)).toEqual({
      success: true,
      csv: 'DUP-CSV',
      responseMessage: 'Duplicated/Already processed.',
    });
  });

  test('error 3001 on a cancellation is a duplicate', () => {
    const result = processSiiResponse(
      response({
        lines: [{ invoiceNumber: 'INV/2019/00001', state: 'Incorrecto', errorCode: 3001 }],
      }),
      [document({ state: 'to_cancel' })],
    );
    expect(result.get(1)).toEqual({
      success: true,
      csv: 'DOC-CSV',
      responseMessage: 'Duplicated/Already processed.',
    });
  });

  test('error 1117 asks for a retry, unless already retrying', () => {
    const lines = [
      {
        invoiceNumber: 'INV/2019/00001',
        state: 'Incorrecto',
        errorCode: 1117,
        errorDescription: 'Locked',
      },
    ];
    expect(processSiiResponse(response({ lines }), [document()]).get(1)).toEqual({
      success: false,
      error1117: true,
    });
    expect(
      processSiiResponse(response({ lines }), [document()], { error1117: true }).get(1),
    ).toEqual({
      success: false,
      responseMessage: '[1117] Locked',
    });
  });

  test('a generic error keeps the code and description', () => {
    const result = processSiiResponse(
      response({
        lines: [
          {
            invoiceNumber: 'INV/2019/00001',
            state: 'Incorrecto',
            errorCode: 1000,
            errorDescription: 'Bad',
          },
        ],
      }),
      [document()],
    );
    expect(result.get(1)).toEqual({ success: false, responseMessage: '[1000] Bad' });
  });

  test('an unmentioned document falls back to Unknown response state', () => {
    const result = processSiiResponse(response({ lines: [] }), [document()]);
    expect(result.get(1)).toEqual({ success: false, responseMessage: 'Unknown response state' });
  });

  test('purchase documents are matched by reference, then by partner NIF', () => {
    const documents = [
      document({ id: 1, isSale: false, partnerNif: 'A' }),
      document({ id: 2, isSale: false, partnerNif: 'B' }),
    ];
    const result = processSiiResponse(
      response({
        lines: [{ invoiceNumber: 'sup0001', state: 'Correcto', partnerNif: 'B', csv: 'B-CSV' }],
      }),
      documents,
    );
    expect(result.get(2)).toEqual({ success: true, csv: 'B-CSV', responseMessage: 'Correcto' });
    expect(result.get(1)).toEqual({ success: false, responseMessage: 'Unknown response state' });
  });

  test('sale documents are matched by invoice name, truncated to 60 characters', () => {
    const invoiceName = 'INV/2019/00001-very-long-name-that-is-truncated-to-sixty-characters-xx';
    const result = processSiiResponse(
      response({ lines: [{ invoiceNumber: invoiceName.slice(0, 60), state: 'Correcto' }] }),
      [document({ invoiceName })],
    );
    expect(result.get(1)?.success).toBe(true);
  });
});
