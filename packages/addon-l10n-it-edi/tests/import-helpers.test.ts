import { describe, expect, test } from 'bun:test';
import {
  applyImportDiscounts,
  capwords,
  effectiveWithholdingPercentage,
  partnerInfo,
  partnerSearchDomains,
  paymentInfo,
  pensionFundTaxForLine,
  taxableAmountFromSummaryData,
  xmlFloat,
  xmlText,
} from '@odoo/addon-l10n-it-edi';

describe('FatturaPA import helpers', () => {
  test('XML text and float extraction', () => {
    // account_move.py:36-44.
    expect(xmlText([' a ', null, 'b'])).toBe('a');
    expect(xmlText([' a ', null, 'b'], true)).toEqual(['a', 'b']);
    expect(xmlText([null])).toBe('');
    expect(xmlFloat(' 12.5 ')).toBe(12.5);
    expect(xmlFloat('nope')).toBe(0);
    expect(xmlFloat(null)).toBe(0);
  });

  test('capwords capitalizes each word like Python', () => {
    expect(capwords('VIALE ROMA 543')).toBe('Viale Roma 543');
    expect(capwords('  via   torino 38-B ')).toBe('Via Torino 38-b');
  });

  test('partner search domains are tried in order', () => {
    // account_move.py:1463-1473.
    expect(
      partnerSearchDomains({
        vat: 'IT00465840031',
        codiceFiscale: '93026890017',
        email: 'a@b.it',
        destinationCode: 'ABC1234',
      }),
    ).toEqual([
      [
        ['vat', 'ilike', 'IT00465840031'],
        ['l10n_it_pa_index', 'ilike', 'ABC1234'],
      ],
      [['vat', 'ilike', 'IT00465840031']],
      [['l10n_it_codice_fiscale', 'in', ['IT93026890017', '93026890017']]],
      ['|', ['email', '=', 'a@b.it'], ['l10n_it_pec_email', '=', 'a@b.it']],
    ]);
    expect(partnerSearchDomains({ vat: '/', codiceFiscale: false, email: false })).toEqual([]);
    expect(partnerSearchDomains({ vat: 'IT00465840031', destinationCode: false })).toEqual([
      [['vat', 'ilike', 'IT00465840031']],
    ]);
  });

  test('payment nodes map to payment info and total', () => {
    // account_move.py:1593-1610.
    const result = paymentInfo([
      {
        accountNumber: 'IT60X0542811101000000123456',
        paymentMode: 'MP05',
        invoiceDateDue: '2022-03-24',
        amount: '80.40',
        paymentCode: 'PC1',
      },
      { amount: '19.60' },
    ]);
    expect(result.amountTotal).toBe(100);
    expect(result.info[0]).toEqual({
      accountNumber: 'IT60X0542811101000000123456',
      paymentMode: 'MP05',
      invoiceDateDue: new Date(Date.UTC(2022, 2, 24)),
      amount: 80.4,
      paymentCode: 'PC1',
    });
    expect(result.info[1]).toEqual({
      accountNumber: false,
      paymentMode: false,
      invoiceDateDue: false,
      amount: 19.6,
      paymentCode: false,
    });
  });

  test('partner info reads name, VAT, country and address', () => {
    // account_move.py:1612-1682; values from tests/import_xmls/IT01234567890_FPR01.xml.
    const seller = partnerInfo({
      anagrafica: { denominazione: "SOCIETA' ALPHA SRL" },
      idFiscaleIva: { idPaese: 'IT', idCodice: '01234560157' },
      sede: { nazione: 'IT', indirizzo: 'VIALE ROMA 543', cap: '07100', comune: 'SASSARI' },
    });
    expect(seller).toEqual({
      postalAddress: { countryCode: 'IT', street: 'Viale Roma 543', city: 'Sassari', zip: '07100' },
      vat: 'IT01234560157',
      codiceFiscale: false,
      isCompany: true,
      name: "SOCIETA' ALPHA SRL",
      phone: false,
      email: false,
    });

    // A company codice fiscale is reused as VAT when it is a valid VAT.
    const buyer = partnerInfo({
      anagrafica: { denominazione: 'DITTA BETA' },
      codiceFiscale: '01234560157',
      sede: { nazione: 'IT', indirizzo: 'VIA TORINO 38-B', cap: '00145', comune: 'ROMA' },
    });
    expect(buyer).toMatchObject({
      vat: 'IT01234560157',
      codiceFiscale: '01234560157',
      isCompany: true,
    });

    // A personal codice fiscale marks a physical person, with no VAT.
    const person = partnerInfo({
      anagrafica: { nome: 'MARIO', cognome: 'ROSSI' },
      codiceFiscale: 'MRTMTT91D08F205J',
      sede: { nazione: 'IT' },
    });
    expect(person).toMatchObject({ name: 'ROSSI MARIO', vat: '/', isCompany: false });

    // Without Anagrafica the fields are read on the node itself (simplified invoices).
    const simplified = partnerInfo({
      denominazione: 'BAR',
      sede: { nazione: 'FR', comune: 'Paris' },
    });
    expect(simplified).toMatchObject({
      name: 'BAR',
      vat: '/',
      postalAddress: { countryCode: 'FR', city: 'Paris', zip: false },
    });
    expect(simplified.postalAddress.street).toBe(false);
  });

  test('the withholding percentage is recomputed from the summary data', () => {
    // account_move.py:2020-2034.
    expect(
      effectiveWithholdingPercentage(1000, [{ aliquotaIva: -23, imponibileImporto: 500 }]),
    ).toBe(-11.5);
    expect(
      effectiveWithholdingPercentage(1000, [{ aliquotaIva: -23, imponibileImporto: 200 }]),
    ).toBe(-4.6);
    expect(effectiveWithholdingPercentage(1000, [])).toBe(-23);
    expect(effectiveWithholdingPercentage(0, [{ aliquotaIva: -23, imponibileImporto: 500 }])).toBe(
      -23,
    );
  });

  test('discounts apply in order to the unit price', () => {
    // account_move.py:2078-2104.
    const percent = applyImportDiscounts({
      priceUnit: 100,
      quantity: 2,
      rounding: 0.01,
      discounts: [{ type: 'SC', percentage: '10' }],
      expectedTotal: 180,
    });
    expect(percent).toMatchObject({ currentUnitPrice: 90, discount: 10, mismatch: false });
    const surcharge = applyImportDiscounts({
      priceUnit: 100,
      quantity: 1,
      rounding: 0.01,
      discounts: [{ type: 'MG', percentage: '5' }],
      expectedTotal: 105,
    });
    expect(surcharge).toMatchObject({ currentUnitPrice: 105, discount: -5, mismatch: false });
    const amount = applyImportDiscounts({
      priceUnit: 100,
      quantity: 1,
      rounding: 0.01,
      discounts: [{ type: 'SC', amount: '10' }],
      expectedTotal: 100,
    });
    expect(amount).toMatchObject({ currentUnitPrice: 90, mismatch: true });
  });

  test('the taxable amount sums the summary data', () => {
    // account_move.py:2753-2757.
    expect(taxableAmountFromSummaryData([10, 20.5])).toBe(30.5);
    expect(taxableAmountFromSummaryData([])).toBe(0);
  });

  test('pension fund taxes match the line rate, reason and AswCassPre tag', () => {
    // account_move.py:2716-2751.
    const taxes = new Map([
      [
        '22|',
        [
          { id: 1, type: 'TC02', amount: 4 },
          { id: 2, type: 'TC01', amount: 2 },
        ],
      ],
    ]);
    expect(
      pensionFundTaxForLine({ taxRate: 22, exemptionReason: false, pensionFundTaxes: taxes }),
    ).toEqual([
      { id: 1, type: 'TC02', amount: 4 },
      { id: 2, type: 'TC01', amount: 2 },
    ]);
    expect(
      pensionFundTaxForLine({ taxRate: 0, exemptionReason: false, pensionFundTaxes: taxes }),
    ).toBe(null);
    expect(
      pensionFundTaxForLine({ taxRate: 10, exemptionReason: false, pensionFundTaxes: taxes }),
    ).toBe(null);

    const withTags = {
      taxRate: 22,
      exemptionReason: false as const,
      pensionFundTaxes: taxes,
      hasAssoSoftwareTags: true,
      altriDati: [{ tipoDato: 'AswCassPre', riferimentoTesto: 'TC02 (4%)' }],
    };
    expect(pensionFundTaxForLine(withTags)).toEqual([{ id: 1, type: 'TC02', amount: 4 }]);
    expect(pensionFundTaxForLine({ ...withTags, altriDati: [] })).toBe(null);
    expect(
      pensionFundTaxForLine({
        ...withTags,
        altriDati: [{ tipoDato: 'AswCassPre', riferimentoTesto: 'TC09 (4%)' }],
      }),
    ).toBe(null);
    expect(
      pensionFundTaxForLine({
        ...withTags,
        altriDati: [{ tipoDato: 'AswCassPre', riferimentoTesto: null }],
      }),
    ).toEqual([
      { id: 1, type: 'TC02', amount: 4 },
      { id: 2, type: 'TC01', amount: 2 },
    ]);
  });
});
