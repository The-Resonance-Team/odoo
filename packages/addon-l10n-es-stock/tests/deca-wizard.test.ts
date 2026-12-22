import { describe, expect, test } from 'bun:test';

import {
  buildDecaAttachmentName,
  buildDecaContentUrl,
  buildDecaDownloadAction,
  buildDecaReportData,
  planDecaGeneration,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_es_stock/wizard/l10n_es_deca_wizard.py
// :25-58 (action_generate_deca). l10n_es_stock ships no Odoo tests.

describe('buildDecaAttachmentName (:28)', () => {
  test('one picking names the DeCA after it', () => {
    expect(buildDecaAttachmentName(['WH/OUT/0001'])).toBe('DeCA - WH/OUT/0001');
  });

  test('several pickings span the first and the last', () => {
    expect(buildDecaAttachmentName(['WH/OUT/0001', 'WH/OUT/0002', 'WH/OUT/0003'])).toBe(
      'DeCA - WH/OUT/0001 -- WH/OUT/0003',
    );
  });

  test('an empty picking_ids raises in Odoo (IndexError)', () => {
    expect(() => buildDecaAttachmentName([])).toThrow('picking_ids is required');
  });
});

describe('buildDecaContentUrl (:39)', () => {
  test('the attachment content is embedded with its access token', () => {
    expect(
      buildDecaContentUrl({
        baseUrl: 'https://example.odoo.com',
        attachmentId: 12n,
        accessToken: 'abc-123',
      }),
    ).toBe('https://example.odoo.com/web/content/12?access_token=abc-123&download=true');
  });
});

describe('buildDecaReportData (:41-48)', () => {
  test('every wizard value is copied under its report key', () => {
    expect(
      buildDecaReportData(
        {
          tractorLicensePlate: '1234 ABC',
          trailerLicensePlate: null,
          authorizationObservation: 'ADR',
          senderId: 5n,
          carrierId: null,
        },
        'https://example.odoo.com/web/content/12?access_token=abc&download=true',
      ),
    ).toEqual({
      deca_url: 'https://example.odoo.com/web/content/12?access_token=abc&download=true',
      tractor_license_plate: '1234 ABC',
      trailer_license_plate: null,
      authorization_observation: 'ADR',
      sender_contact_id: 5n,
      carrier_contact_id: null,
    });
  });
});

describe('buildDecaDownloadAction (:54-58)', () => {
  test('the action downloads the attachment and closes the dialog', () => {
    expect(buildDecaDownloadAction(12n)).toEqual({
      type: 'ir.actions.act_url',
      url: '/web/content/12?download=true',
      close: true,
    });
  });
});

describe('planDecaGeneration (action_generate_deca, :25-58)', () => {
  test('the attachment, URL, report data and action are planned together', () => {
    expect(
      planDecaGeneration({
        pickings: [
          { id: 1n, name: 'WH/OUT/0001' },
          { id: 2n, name: 'WH/OUT/0002' },
        ],
        attachmentId: 12n,
        accessToken: 'abc',
        baseUrl: 'https://example.odoo.com',
        tractorLicensePlate: '1234 ABC',
        trailerLicensePlate: '5678 DEF',
        authorizationObservation: null,
        senderId: null,
        carrierId: 9n,
      }),
    ).toEqual({
      attachment: {
        name: 'DeCA - WH/OUT/0001 -- WH/OUT/0002',
        res_model: 'stock.picking',
        res_id: 1n,
      },
      decaUrl: 'https://example.odoo.com/web/content/12?access_token=abc&download=true',
      reportData: {
        deca_url: 'https://example.odoo.com/web/content/12?access_token=abc&download=true',
        tractor_license_plate: '1234 ABC',
        trailer_license_plate: '5678 DEF',
        authorization_observation: null,
        sender_contact_id: null,
        carrier_contact_id: 9n,
      },
      action: { type: 'ir.actions.act_url', url: '/web/content/12?download=true', close: true },
    });
  });
});
