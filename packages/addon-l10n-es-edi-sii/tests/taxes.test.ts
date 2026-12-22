import { describe, expect, test } from 'bun:test';

import { EUR, company, line, tax } from './fixtures';

import { invoiceTaxDetailsInfo } from '../index';

const iva10 = tax({ id: 1, amount: 10, l10nEsType: 'sujeto' });
const irpf1 = tax({ id: 3, amount: -1, l10nEsType: 'retencion' });
const nsLoc = tax({ id: 4, amount: 0, l10nEsType: 'no_sujeto_loc' });
const exentoE5 = tax({ id: 5, amount: 0, l10nEsType: 'exento', l10nEsExemptReason: 'E5' });
const ignore = tax({ id: 6, amount: 0, l10nEsType: 'ignore' });
const isp21 = tax({ id: 7, amount: 21, l10nEsType: 'sujeto_isp' });
const recargo14 = tax({ id: 8, amount: 1.4, l10nEsType: 'recargo' });

const companyInput = (() => {
  const c = company();
  return { currency: c.currency, taxCalculationRoundingMethod: c.taxCalculationRoundingMethod };
})();

const details = (
  isSaleDocument: boolean,
  isRefund: boolean,
  lines: Parameters<typeof invoiceTaxDetailsInfo>[0]['lines'],
  filterInvoiceLine?: Parameters<typeof invoiceTaxDetailsInfo>[0]['filterInvoiceLine'],
) =>
  invoiceTaxDetailsInfo({
    lines,
    company: companyInput,
    isSaleDocument,
    isRefund,
    filterInvoiceLine,
  });

describe('invoiceTaxDetailsInfo', () => {
  test('sale 10% tax builds the S1 NoExenta detail', () => {
    const result = details(true, false, [line(1, 100, [iva10])]);
    expect(result.taxDetailsInfo).toEqual({
      Sujeta: {
        NoExenta: {
          TipoNoExenta: 'S1',
          DesgloseIVA: {
            DetalleIVA: [{ TipoImpositivo: 10, BaseImponible: 100, CuotaRepercutida: 10 }],
          },
        },
      },
    });
    expect(result.taxDetails).toEqual({
      baseAmount: 100,
      taxAmount: 10,
      baseAmountCurrency: 100,
      taxAmountCurrency: 10,
    });
    expect(result.S1List).toHaveLength(1);
    expect(result.S2List).toHaveLength(0);
  });

  test('ignore taxes are excluded even from the base amount', () => {
    const result = details(true, false, [line(1, 100, [iva10]), line(2, 200, [ignore])]);
    expect(result.taxDetails.baseAmount).toBe(100);
    expect(result.taxDetailsInfo.Sujeta?.NoExenta?.DesgloseIVA?.DetalleIVA).toEqual([
      { TipoImpositivo: 10, BaseImponible: 100, CuotaRepercutida: 10 },
    ]);
  });

  test('no_sujeto_loc goes to NoSujeta/ImporteTAIReglasLocalizacion', () => {
    const result = details(true, false, [line(1, 200, [nsLoc])]);
    expect(result.taxDetailsInfo).toEqual({
      NoSujeta: { ImporteTAIReglasLocalizacion: 200 },
    });
  });

  test('exento keeps the exemption cause', () => {
    const result = details(true, false, [line(1, 200, [exentoE5])]);
    expect(result.taxDetailsInfo).toEqual({
      Sujeta: { Exenta: { DetalleExenta: [{ BaseImponible: 200, CausaExencion: 'E5' }] } },
    });
  });

  test('a retention is reported in the totals and in taxAmountRetention', () => {
    const result = details(true, false, [line(1, 100, [iva10, irpf1])]);
    // 10% IVA on 100 minus the 1% withholding (-1).
    expect(result.taxDetails.taxAmount).toBe(9);
    expect(result.taxAmountRetention).toBe(-1);
  });

  test('purchase ISP tax is listed as DetalleIVA and is deductible', () => {
    const result = details(false, false, [line(1, 100, [isp21])]);
    expect(result.taxDetailsInfo).toEqual({
      DetalleIVA: [{ BaseImponible: 100, TipoImpositivo: 21, CuotaSoportada: 21 }],
    });
    expect(result.taxAmountDeductible).toBe(21);
  });

  test('recargo de equivalencia is folded into the main IVA line', () => {
    const result = details(true, false, [line(1, 100, [iva10, recargo14])]);
    expect(result.taxDetailsInfo.Sujeta?.NoExenta?.DesgloseIVA?.DetalleIVA).toEqual([
      {
        TipoImpositivo: 10,
        BaseImponible: 100,
        CuotaRepercutida: 10,
        CuotaRecargoEquivalencia: 1.4,
        TipoRecargoEquivalencia: 1.4,
      },
    ]);
  });

  test('refund amounts are negative and the base line is kept per tax', () => {
    const result = details(true, true, [line(1, 100, [iva10])]);
    expect(result.taxDetailsInfo.Sujeta?.NoExenta?.DesgloseIVA?.DetalleIVA).toEqual([
      { TipoImpositivo: 10, BaseImponible: -100, CuotaRepercutida: -10 },
    ]);
    // The raw aggregate is not sign-adjusted; invoiceInfo applies the move sign.
    expect(result.taxDetails.baseAmount).toBe(100);
  });

  test('lines without any tax are filtered out like Odoo all([]) == True', () => {
    const result = details(true, false, [line(1, 100, [])]);
    expect(result.taxDetails.baseAmount).toBe(0);
    expect(result.taxDetailsInfo).toEqual({});
  });

  test('the caller filter splits services from goods', () => {
    const service = tax({ id: 9, amount: 21, l10nEsType: 'sujeto', taxScope: 'service' });
    const goods = tax({ id: 10, amount: 10, l10nEsType: 'sujeto', taxScope: 'consu' });
    const lines = [line(1, 100, [service]), line(2, 200, [goods])];
    const services = details(true, false, lines, (l) =>
      l.taxes.some((t) => 'taxScope' in t && t.taxScope === 'service'),
    );
    expect(services.taxDetails.baseAmount).toBe(100);
    expect(services.taxDetailsInfo.Sujeta?.NoExenta?.DesgloseIVA?.DetalleIVA).toEqual([
      { TipoImpositivo: 21, BaseImponible: 100, CuotaRepercutida: 21 },
    ]);
    expect(EUR.rounding).toBe(0.01);
  });
});
