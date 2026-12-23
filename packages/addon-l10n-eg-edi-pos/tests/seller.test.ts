import { describe, expect, test } from 'bun:test';

import { buildEtaSeller } from '@odoo/addon-l10n-eg-edi-pos';

// Ported from odoo-old/addons/l10n_eg_edi_pos/models/pos_order.py:177-191
// (Odoo 20 @ 67611077d3ee).

describe('the seller block (pos_order.py:177-191)', () => {
  test('maps the branch partner and journal values, unset to empty strings', () => {
    expect(
      buildEtaSeller({
        branchVat: '111222333',
        branchName: 'EG Branch',
        branchIdentifier: '0',
        branchCountryCode: 'EG',
        branchStateName: 'Cairo',
        branchCity: 'Cairo',
        branchStreet: 'Tahrir 1',
        branchBuildingNo: '7',
        branchZip: '11511',
        deviceSerialNumber: 'POS-SN-001',
        activityCode: '8121',
      }),
    ).toEqual({
      rin: '111222333',
      companyTradeName: 'EG Branch',
      branchCode: '0',
      branchAddress: {
        country: 'EG',
        governate: 'Cairo',
        regionCity: 'Cairo',
        street: 'Tahrir 1',
        buildingNumber: '7',
        postalCode: '11511',
      },
      deviceSerialNumber: 'POS-SN-001',
      activityCode: '8121',
    });
    expect(
      buildEtaSeller({
        branchVat: null,
        branchName: null,
        branchIdentifier: null,
        branchCountryCode: null,
        branchStateName: null,
        branchCity: null,
        branchStreet: null,
        branchBuildingNo: null,
        branchZip: null,
        deviceSerialNumber: null,
        activityCode: null,
      }).branchAddress,
    ).toEqual({
      country: '',
      governate: '',
      regionCity: '',
      street: '',
      buildingNumber: '',
      postalCode: '',
    });
  });
});
