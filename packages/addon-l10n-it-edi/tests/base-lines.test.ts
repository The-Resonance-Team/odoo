import { describe, expect, test } from 'bun:test';
import { baseLineXmlValues, ossLineValues } from '@odoo/addon-l10n-it-edi';

describe('FatturaPA DettaglioLinee values', () => {
  test('base line values mirror the DettaglioLinee template', () => {
    // account_move.py:506-587.
    const values = baseLineXmlValues(
      {
        label: 'Line one\nLine two',
        discount: 10,
        quantity: 2,
        grossPriceSubtotal: 200,
        rate: 1,
        isCompanyCurrency: true,
        recordPriceSubtotal: 180,
        priceSubtotal: 180,
        rawTotalExcluded: 180,
        isDownpayment: false,
        vatTaxExemptReason: false,
        quantityPrecisionDigits: 2,
      },
      [{ key: 'a', taxAmountField: 22, taxAmountTypeField: 'percent', skip: false }],
      1,
    );
    expect(values).toEqual({
      numeroLinea: 1,
      descrizione: 'Line one Line two',
      prezzoUnitario: 100,
      scontoMaggiorazioneList: [{ tipo: 'SC', percentuale: 10, importo: null }],
      aliquotaIvaList: [22],
      natura: null,
      altriDatiGestionaliList: [],
      prezzoTotale: 180,
      quantita: 2,
      quantitaPd: 2,
      ritenuta: null,
    });
    // A negative discount is a surcharge, an empty label is NO NAME.
    const surcharge = baseLineXmlValues(
      {
        label: '  ',
        discount: -5,
        quantity: 1,
        grossPriceSubtotal: 10,
        rate: 1,
        isCompanyCurrency: true,
        recordPriceSubtotal: 10.5,
        priceSubtotal: 10.5,
        rawTotalExcluded: 10.5,
        isDownpayment: false,
        quantityPrecisionDigits: 12,
      },
      [],
      2,
    );
    expect(surcharge.descrizione).toBe('NO NAME');
    expect(surcharge.scontoMaggiorazioneList).toEqual([
      { tipo: 'MG', percentuale: 5, importo: null },
    ]);
    expect(surcharge.quantitaPd).toBe(8);
  });

  test('foreign currency lines carry DIVISA and CAMBIO', () => {
    // account_move.py:558-576.
    const date = new Date(Date.UTC(2022, 2, 24));
    const values = baseLineXmlValues(
      {
        label: 'Foreign',
        discount: 0,
        quantity: 1,
        grossPriceSubtotal: 100,
        rate: 2,
        isCompanyCurrency: false,
        currencyName: 'USD',
        invoiceDate: date,
        recordPriceSubtotal: 50,
        priceSubtotal: 50,
        rawTotalExcluded: 50,
        isDownpayment: false,
        quantityPrecisionDigits: 2,
      },
      [{ key: 'a', taxAmountField: 22, taxAmountTypeField: 'percent', skip: false }],
      1,
    );
    expect(values.prezzoUnitario).toBe(50);
    expect(values.altriDatiGestionaliList).toEqual([
      { tipoDato: 'DIVISA', riferimentoTesto: 'USD', riferimentoNumero: 50, riferimentoData: null },
      { tipoDato: 'CAMBIO', riferimentoTesto: null, riferimentoNumero: 2, riferimentoData: date },
    ]);
  });

  test('a down payment reference is appended to a negative line', () => {
    // account_move.py:523-531.
    const values = baseLineXmlValues(
      {
        label: 'Down payment',
        discount: 0,
        quantity: 1,
        grossPriceSubtotal: -100,
        rate: 1,
        isCompanyCurrency: true,
        recordPriceSubtotal: -100,
        priceSubtotal: -100,
        rawTotalExcluded: -100,
        downpaymentMoveNames: ['INV/2022/0001'],
        isDownpayment: false,
        quantityPrecisionDigits: 2,
      },
      [],
      1,
    );
    expect(values.descrizione).toBe('Down payment, INV/2022/0001');
  });

  test('OSS lines split the exempt original from the collecting VAT line', () => {
    // account_move.py:684-708.
    const [baseLine, vatLine] = ossLineValues({
      amlId: 7,
      baseLine: { id: undefined, quantity: 1, priceUnit: 100, discount: 10 },
      vatTax: { amount: 22, countryCode: 'FR' },
      n7TaxId: 'n7',
      n22TaxId: 'n22',
    });
    expect(baseLine).toEqual({
      id: undefined,
      quantity: 1,
      priceUnit: 100,
      discount: 10,
      taxIds: 'n7',
    });
    expect(vatLine).toMatchObject({
      id: '7_vat',
      name: 'VAT FR 19.8 collected via OSS',
      taxIds: 'n22',
      priceUnit: 19.8,
      quantity: 1,
      discount: 0,
    });
  });
});
