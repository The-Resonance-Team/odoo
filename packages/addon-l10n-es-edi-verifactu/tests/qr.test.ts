import { describe, expect, test } from 'bun:test';

import { qrCodeImgUrl, quotePlus, urlEncode, verifactuEndpoints } from '../index';

describe('quotePlus / urlEncode (werkzeug url_quote_plus, url_encode)', () => {
  test('quotes like Python, space as plus', () => {
    expect(quotePlus('INV/2019/00001')).toBe('INV%2F2019%2F00001');
    expect(quotePlus('a b')).toBe('a+b');
    expect(quotePlus("!'()*")).toBe('%21%27%28%29%2A');
    expect(quotePlus('A39200019')).toBe('A39200019');
  });

  test('encodes an ordered mapping', () => {
    expect(urlEncode({ nif: 'A39200019', importe: '1100.00' })).toBe(
      'nif=A39200019&importe=1100.00',
    );
  });
});

describe('qrCodeImgUrl (verifactu_document.py:323-342)', () => {
  const identifier = {
    IDEmisorFactura: 'A39200019',
    NumSerieFactura: 'INV/2019/00001',
    FechaExpedicionFactura: '30-01-2019',
    ImporteTotal: '1100.00',
  };
  const endpointUrl = 'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR';

  test('builds the barcode report URL with the double-encoded validation URL', () => {
    // Expected value from test_json.py::test_invoice_3.
    expect(
      qrCodeImgUrl({ recordIdentifier: identifier, documentType: 'submission', endpointUrl }),
    ).toBe(
      '/report/barcode/?barcode_type=QR&value=https%3A%2F%2Fprewww2.aeat.es%2Fwlpl%2FTIKE-CONT%2FValidarQR%3Fnif%3DA39200019%26numserie%3DINV%252F2019%252F00001%26fecha%3D30-01-2019%26importe%3D1100.00&barLevel=M&width=180&height=180',
    );
  });

  test('no QR without an identifier or for a cancellation', () => {
    expect(
      qrCodeImgUrl({ recordIdentifier: null, documentType: 'submission', endpointUrl }),
    ).toBeNull();
    expect(
      qrCodeImgUrl({ recordIdentifier: identifier, documentType: 'cancellation', endpointUrl }),
    ).toBeNull();
  });
});

describe('verifactuEndpoints (res_company.py:23-47)', () => {
  test('the test environment uses the prewww hosts', () => {
    const endpoints = verifactuEndpoints(true);
    expect(endpoints.wsdl.port).toBe('SistemaVerifactuPruebas');
    expect(endpoints.verifactu).toBe(
      'https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP',
    );
    expect(endpoints.QR).toBe('https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR');
  });

  test('production switches the port and both hosts', () => {
    const endpoints = verifactuEndpoints(false);
    expect(endpoints.wsdl.port).toBe('SistemaVerifactu');
    expect(endpoints.wsdl.service).toBe('sfVerifactu');
    expect(endpoints.wsdl.registration).toBe('RegFactuSistemaFacturacion');
    expect(endpoints.verifactu).toBe(
      'https://www1.agenciatributaria.gob.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP',
    );
    expect(endpoints.QR).toBe('https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQR');
  });
});
