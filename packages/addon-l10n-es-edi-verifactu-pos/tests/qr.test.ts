import { describe, expect, test } from 'bun:test';

import { qrCodeImgUrl, quotePlus, urlEncode } from '@odoo/addon-l10n-es-edi-verifactu-pos';

const QR_ENDPOINT = 'https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR';

describe('werkzeug quoting', () => {
  // l10n_es_edi_verifactu/models/verifactu_document.py:323-342
  test('quote_plus encodes the default unsafe set', () => {
    expect(quotePlus('a b')).toBe('a+b');
    expect(quotePlus("!'()*")).toBe('%21%27%28%29%2A');
    expect(quotePlus('INV/2019/00001')).toBe('INV%2F2019%2F00001');
    expect(quotePlus('_.-~')).toBe('_.-~');
  });

  test('url_encode keeps the mapping order', () => {
    expect(urlEncode({ nif: 'A39200019', numserie: 'INV/2019/00001' })).toBe(
      'nif=A39200019&numserie=INV%2F2019%2F00001',
    );
  });
});

describe('_get_qr_code_img_url', () => {
  test('Odoo 20 test_invoice_3 vector', () => {
    // l10n_es_edi_verifactu/tests/test_json.py test_invoice_3
    expect(
      qrCodeImgUrl({
        recordIdentifier: {
          IDEmisorFactura: 'A39200019',
          NumSerieFactura: 'INV/2019/00001',
          FechaExpedicionFactura: '30-01-2019',
          ImporteTotal: '1100.00',
        },
        documentType: 'submission',
        endpointUrl: QR_ENDPOINT,
      }),
    ).toBe(
      '/report/barcode/?barcode_type=QR&value=https%3A%2F%2Fprewww2.aeat.es%2Fwlpl%2FTIKE-CONT%2FValidarQR%3Fnif%3DA39200019%26numserie%3DINV%252F2019%252F00001%26fecha%3D30-01-2019%26importe%3D1100.00&barLevel=M&width=180&height=180',
    );
  });

  test('only a submission with an identifier has all QR values', () => {
    const recordIdentifier = {
      IDEmisorFactura: 'A39200019',
      NumSerieFactura: '1/000001',
      FechaExpedicionFactura: '30-12-2024',
      ImporteTotal: '121.00',
    };
    expect(
      qrCodeImgUrl({ recordIdentifier, documentType: 'cancellation', endpointUrl: QR_ENDPOINT }),
    ).toBeNull();
    expect(
      qrCodeImgUrl({
        recordIdentifier: null,
        documentType: 'submission',
        endpointUrl: QR_ENDPOINT,
      }),
    ).toBeNull();
  });
});
