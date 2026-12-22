import { describe, expect, test } from 'bun:test';

import { databaseIdentifier, fingerprint, sha256Upper } from '../index';
import type { FingerprintRenderVals } from '../index';

// Vectors transcribed from l10n_es_edi_verifactu/tests/test_json.py::test_huella_generation,
// itself taken from the AEAT fingerprint documentation examples.

describe('fingerprint (verifactu_document.py:936-956)', () => {
  test('first record of a chain', () => {
    const renderValues: FingerprintRenderVals = {
      cancellation: false,
      recordType: 'RegistroAlta',
      RegistroAlta: {
        IDFactura: {
          IDEmisorFactura: '  89890001K  ',
          NumSerieFactura: '  12345678/G33  ',
          FechaExpedicionFactura: '  01-01-2024  ',
        },
        TipoFactura: '  F1  ',
        CuotaTotal: '  12.35  ',
        ImporteTotal: '  123.45  ',
        Encadenamiento: { PrimerRegistro: 'S' },
        FechaHoraHusoGenRegistro: '  2024-01-01T19:20:30+01:00  ',
      },
    };
    expect(fingerprint(renderValues)).toBe(
      '3C464DAF61ACB827C65FDA19F352A4E3BDC2C640E9E9FC4CC058073F38F12F60',
    );
  });

  test('next record chains the previous Huella', () => {
    const renderValues: FingerprintRenderVals = {
      cancellation: false,
      recordType: 'RegistroAlta',
      RegistroAlta: {
        IDFactura: {
          IDEmisorFactura: '  89890001K  ',
          NumSerieFactura: '  12345679/G34  ',
          FechaExpedicionFactura: '  01-01-2024  ',
        },
        TipoFactura: '  F1  ',
        CuotaTotal: '  12.35  ',
        ImporteTotal: '  123.45  ',
        Encadenamiento: {
          RegistroAnterior: {
            Huella: '3C464DAF61ACB827C65FDA19F352A4E3BDC2C640E9E9FC4CC058073F38F12F60',
          },
        },
        FechaHoraHusoGenRegistro: '  2024-01-01T19:20:35+01:00  ',
      },
    };
    expect(fingerprint(renderValues)).toBe(
      'F7B94CFD8924EDFF273501B01EE5153E4CE8F259766F88CF6ACB8935802A2B97',
    );
  });

  test('cancellation only hashes the cancellation IDFactura fields', () => {
    const renderValues: FingerprintRenderVals = {
      cancellation: true,
      recordType: 'RegistroAnulacion',
      RegistroAnulacion: {
        IDFactura: {
          IDEmisorFacturaAnulada: '  89890001K  ',
          NumSerieFacturaAnulada: '  12345679/G34  ',
          FechaExpedicionFacturaAnulada: '  01-01-2024  ',
        },
        Encadenamiento: {
          RegistroAnterior: {
            Huella: 'F7B94CFD8924EDFF273501B01EE5153E4CE8F259766F88CF6ACB8935802A2B97',
          },
        },
        FechaHoraHusoGenRegistro: '  2024-01-01T19:20:40+01:00  ',
      },
    };
    expect(fingerprint(renderValues)).toBe(
      '177547C0D57AC74748561D054A9CEC14B4C4EA23D1BEFD6F2E69E3A388F90C68',
    );
  });
});

describe('hash helpers (verifactu_document.py:40-43,873-876)', () => {
  test('sha256Upper is the uppercase hex SHA-256', () => {
    expect(sha256Upper('abc')).toBe(
      'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD',
    );
    expect(sha256Upper('')).toBe(
      'E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855',
    );
  });

  test('databaseIdentifier hashes the database uuid', () => {
    // The tests fixture mocks _get_db_identifier with this value (tests/common.py:22).
    expect(databaseIdentifier('7244834601315494189')).toBe(sha256Upper('7244834601315494189'));
    expect(databaseIdentifier('7244834601315494189')).toHaveLength(64);
  });
});
