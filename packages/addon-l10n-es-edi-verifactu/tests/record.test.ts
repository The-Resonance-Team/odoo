import { describe, expect, test } from 'bun:test';

import {
  attachmentFilename,
  extractRecordIdentifiers,
  extractRecordKey,
  parseDocumentJson,
  recordKey,
  recordTypeOf,
} from '../index';
describe('extractRecordIdentifiers (verifactu_document.py:227-257)', () => {
  test('a submission returns the IDFactura, fingerprint, QR and rectification fields', () => {
    const identifier = extractRecordIdentifiers({
      RegistroAlta: {
        IDFactura: {
          IDEmisorFactura: 'A39200019',
          NumSerieFactura: 'INV/2019/00001',
          FechaExpedicionFactura: '30-01-2019',
        },
        TipoFactura: 'F1',
        CuotaTotal: '163.00',
        ImporteTotal: '1463.00',
        FechaHoraHusoGenRegistro: '2024-12-05T01:00:00+01:00',
        Huella: '5ABD7609807FB468070E20E4D7FD92109DA0F12F9D9008919958B3DEAA034EA9',
      },
    });
    expect(identifier).toEqual({
      FechaHoraHusoGenRegistro: '2024-12-05T01:00:00+01:00',
      Huella: '5ABD7609807FB468070E20E4D7FD92109DA0F12F9D9008919958B3DEAA034EA9',
      IDEmisorFactura: 'A39200019',
      NumSerieFactura: 'INV/2019/00001',
      FechaExpedicionFactura: '30-01-2019',
      TipoFactura: 'F1',
      CuotaTotal: '163.00',
      ImporteTotal: '1463.00',
    });
  });

  test('a cancellation reads the *Anulada names and keeps the optional operation date', () => {
    const identifier = extractRecordIdentifiers({
      RegistroAnulacion: {
        IDFactura: {
          IDEmisorFacturaAnulada: 'A39200019',
          NumSerieFacturaAnulada: 'INV/2019/00026',
          FechaExpedicionFacturaAnulada: '30-12-2024',
        },
        FechaHoraHusoGenRegistro: '2024-12-05T01:00:00+01:00',
        Huella: 'F17D3B947483B817E20F83110B76F877183C17B918EA5754150AA2FCA04641A4',
      },
    });
    expect(identifier.IDEmisorFactura).toBe('A39200019');
    expect(identifier.NumSerieFactura).toBe('INV/2019/00026');
    expect(identifier.FechaExpedicionFactura).toBe('30-12-2024');
    expect(identifier.TipoFactura).toBeUndefined();
  });

  test('FechaOperacion is optional on a submission', () => {
    const identifier = extractRecordIdentifiers({
      RegistroAlta: {
        IDFactura: {
          IDEmisorFactura: 'A39200019',
          NumSerieFactura: 'INV/2019/00001',
          FechaExpedicionFactura: '30-01-2019',
        },
        TipoFactura: 'F1',
        CuotaTotal: '63.80',
        ImporteTotal: '363.80',
        FechaOperacion: '01-02-2019',
        FechaHoraHusoGenRegistro: '2024-12-05T01:00:00+01:00',
        Huella: '6209A475057BC1E57EC531BEA8F2A1DF76BAA5CC701C12BB4C58C801B81D027E',
      },
    });
    expect(identifier.FechaOperacion).toBe('01-02-2019');
  });
});

describe('record keys (verifactu_document.py:1116,1300-1302)', () => {
  test('the key is the Python str of the (issuer, name) tuple', () => {
    expect(recordKey('A39200019', 'INV/2019/00026')).toBe("('A39200019', 'INV/2019/00026')");
    expect(
      extractRecordKey({
        RegistroAlta: {
          IDFactura: {
            IDEmisorFactura: 'A39200019',
            NumSerieFactura: 'INV/2019/00026',
            FechaExpedicionFactura: '30-12-2024',
          },
        },
      }),
    ).toBe("('A39200019', 'INV/2019/00026')");
  });

  test('quotes in a name are escaped like Python repr', () => {
    expect(recordKey('A39200019', "O'Hara/1")).toBe("('A39200019', 'O\\'Hara/1')");
  });
});

describe('document helpers (verifactu_document.py:214-219,232-233)', () => {
  test('parseDocumentJson returns {} without content', () => {
    expect(parseDocumentJson(null)).toEqual({});
    expect(parseDocumentJson('')).toEqual({});
    expect(parseDocumentJson('{"RegistroAlta": {"IDFactura": {"NIF": "A"}}}')).toEqual({
      RegistroAlta: { IDFactura: { NIF: 'A' } },
    });
  });

  test('attachmentFilename names the JSON and XML files (verifactu_document.py:202-207,1316-1323)', () => {
    expect(
      attachmentFilename({ documentType: 'submission', chainIndex: 3, extension: 'json' }),
    ).toBe('verifactu_registro_3_alta.json');
    expect(
      attachmentFilename({ documentType: 'cancellation', chainIndex: 4, extension: 'xml' }),
    ).toBe('verifactu_registro_4_anulacion.xml');
  });

  test('recordTypeOf distinguishes cancellation from submission', () => {
    expect(recordTypeOf({ RegistroAnulacion: { IDFactura: {} } })).toBe('RegistroAnulacion');
    expect(recordTypeOf({ RegistroAlta: { IDFactura: {} } })).toBe('RegistroAlta');
  });
});
