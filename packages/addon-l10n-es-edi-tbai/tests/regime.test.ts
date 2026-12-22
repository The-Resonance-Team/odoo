import { describe, expect, test } from 'bun:test';
import {
  invoiceRegimeCode,
  nosujetoCausa,
  regimeAvailableCodes,
  regimeCodeAeat,
  regimeCodeValue,
  regimeKeyOverride,
  specialVatRegimeCodes,
  TBAI_EXTRA_CODES_SALE,
  tbaiRegimeCodeLabels,
} from '@odoo/addon-l10n-es-edi-tbai';

describe('regime codes (l10n_es account_tax.py:139-141, tbai document:471-472)', () => {
  test('the internal suffix is dropped', () => {
    expect(regimeCodeAeat('11_vf')).toBe('11');
    expect(regimeCodeAeat('18_iva')).toBe('18');
    expect(regimeCodeAeat(null)).toBe(false);
  });

  test('the invoice code defaults to 01', () => {
    expect(invoiceRegimeCode('11_vf')).toBe('11');
    expect(invoiceRegimeCode(null)).toBe('01');
  });

  test('the TicketBAI Claves value is a one-element list', () => {
    expect(regimeCodeValue('01')).toEqual({ regimeKey: ['01'] });
  });
});

describe('specialVatRegimeCodes (l10n_es res_company.py:32-39, tbai res_company.py:96-102)', () => {
  const base = {
    cash_basis: '07',
    equivalence_surcharge: '18_iva',
    reagyp: '19_iva',
    simplified: '20',
  };

  test('TicketBAI overrides two codes when enabled', () => {
    expect(specialVatRegimeCodes({ isTbaiEnabled: true, baseCodes: base })).toEqual({
      cash_basis: '07',
      equivalence_surcharge: '51',
      reagyp: '19_iva',
      simplified: '52',
    });
  });

  test('the shared catalog otherwise', () => {
    expect(specialVatRegimeCodes({ isTbaiEnabled: false, baseCodes: base })).toEqual(base);
  });
});

describe('regimeAvailableCodes (l10n_es res_company.py:41-52, tbai res_company.py:104-111)', () => {
  test('sale adds the five TicketBAI codes when enabled', () => {
    expect(
      regimeAvailableCodes({ use: 'sale', isTbaiEnabled: true, baseCodes: ['01', '02_sale'] }),
    ).toEqual(['01', '02_sale', ...TBAI_EXTRA_CODES_SALE]);
  });

  test('purchase and disabled companies keep the shared list', () => {
    expect(
      regimeAvailableCodes({ use: 'purchase', isTbaiEnabled: true, baseCodes: ['01'] }),
    ).toEqual(['01']);
    expect(regimeAvailableCodes({ use: 'sale', isTbaiEnabled: false, baseCodes: ['01'] })).toEqual([
      '01',
    ]);
  });
});

describe('tbaiRegimeCodeLabels (tbai account_tax.py:11-33)', () => {
  test('adds five labels to the shared ones', () => {
    const labels = tbaiRegimeCodeLabels({ '01': '01 - General regime' });
    expect(labels['01']).toBe('01 - General regime');
    expect(labels['51']).toBe('51 - Equivalence surcharge');
    expect(labels['19']).toContain('REAGYP');
    expect(Object.keys(labels)).toHaveLength(6);
  });
});

describe('regimeKeyOverride (l10n_es_edi_tbai_document.py:459-463)', () => {
  test('Canarias/Ceuta/Melilla with a localization tax forces 08', () => {
    for (const stateCode of ['TF', 'GC', 'CE', 'ME']) {
      expect(
        regimeKeyOverride({
          partnerCountryCode: 'ES',
          partnerStateCode: stateCode,
          taxL10nEsTypes: ['no_sujeto_loc'],
        }),
      ).toEqual(['08']);
    }
  });

  test('other partners and taxes keep the invoice code', () => {
    expect(
      regimeKeyOverride({
        partnerCountryCode: 'ES',
        partnerStateCode: 'M',
        taxL10nEsTypes: ['no_sujeto_loc'],
      }),
    ).toBeNull();
    expect(
      regimeKeyOverride({
        partnerCountryCode: 'BE',
        partnerStateCode: 'TF',
        taxL10nEsTypes: ['no_sujeto_loc'],
      }),
    ).toBeNull();
    expect(
      regimeKeyOverride({
        partnerCountryCode: 'ES',
        partnerStateCode: 'TF',
        taxL10nEsTypes: ['sujeto'],
      }),
    ).toBeNull();
  });
});

describe('nosujetoCausa (account_move.py:296-306)', () => {
  test('OSS and Canarias use IE, everything else RL', () => {
    expect(nosujetoCausa('17')).toBe('IE');
    expect(nosujetoCausa('54')).toBe('IE');
    expect(nosujetoCausa('01')).toBe('RL');
  });
});
