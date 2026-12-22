import { describe, expect, test } from 'bun:test';
import {
  buildImporteDesglose,
  buildTaxDetailsInfo,
  tbaiTaxGroupingKey,
  type TbaiTaxDetailsValue,
  type TbaiTaxGroupingKey,
} from '@odoo/addon-l10n-es-edi-tbai';

function key(overrides: Partial<TbaiTaxGroupingKey> = {}): TbaiTaxGroupingKey {
  return { l10nEsType: 'sujeto', isRefund: false, appliedTaxAmount: 21, ...overrides };
}

function value(
  groupingKey: TbaiTaxGroupingKey | null,
  baseAmount: number,
  taxAmount: number,
): TbaiTaxDetailsValue {
  return { groupingKey, baseAmount, taxAmount };
}

describe('tbaiTaxGroupingKey (l10n_es_edi_tbai_document.py:576-590)', () => {
  test('copies the tax fields and the document flags', () => {
    expect(
      tbaiTaxGroupingKey({
        tax: {
          amount: 21,
          l10nEsType: 'exento',
          l10nEsExemptReason: 'E1',
          l10nEsBienInversion: true,
          taxScope: 'consu',
        },
        isReverseCharge: true,
        isRefund: true,
      }),
    ).toEqual({
      appliedTaxAmount: 21,
      l10nEsType: 'exento',
      l10nEsExemptReason: 'E1',
      l10nEsBienInversion: true,
      isReverseCharge: true,
      taxScope: 'consu',
      isRefund: true,
    });
  });

  test('the exemption reason is kept only for exempt taxes', () => {
    expect(
      tbaiTaxGroupingKey({
        tax: { amount: 21, l10nEsType: 'sujeto', l10nEsExemptReason: 'E1' },
        isReverseCharge: false,
        isRefund: false,
      }).l10nEsExemptReason,
    ).toBe(false);
  });
});

describe('buildTaxDetailsInfo (l10n_es_edi_tbai_document.py:505-571)', () => {
  test('a subject tax fills DetalleIVA and the S1 list; TipoNoExenta is S2', () => {
    const info = buildTaxDetailsInfo([value(key(), 4000, 840)]);
    expect(info.sujetaNoSujeta).toEqual({
      Sujeta: {
        NoExenta: {
          DesgloseIVA: {
            DetalleIVA: [{ TipoImpositivo: 21, BaseImponible: 4000, CuotaRepercutida: 840 }],
          },
          TipoNoExenta: 'S2',
        },
      },
    });
    expect(info.sujeto).toHaveLength(1);
    expect(info.sujetoIsp).toEqual([]);
  });

  test('an ISP tax fills the S2 list; TipoNoExenta is S1', () => {
    const info = buildTaxDetailsInfo([value(key({ l10nEsType: 'sujeto_isp' }), 4000, 0)]);
    expect(info.sujeto).toEqual([]);
    expect(info.sujetoIsp).toHaveLength(1);
    expect(info.sujetaNoSujeta.Sujeta?.NoExenta?.TipoNoExenta).toBe('S1');
  });

  test('both subject kinds give S3', () => {
    const info = buildTaxDetailsInfo([
      value(key(), 100, 21),
      value(key({ l10nEsType: 'sujeto_isp' }), 200, 0),
    ]);
    expect(info.sujetaNoSujeta.Sujeta?.NoExenta?.TipoNoExenta).toBe('S3');
    expect(info.sujeto).toHaveLength(1);
    expect(info.sujetoIsp).toHaveLength(1);
  });

  test('an exempt tax fills DetalleExenta with its cause', () => {
    const info = buildTaxDetailsInfo([
      value(key({ l10nEsType: 'exento', l10nEsExemptReason: 'E1' }), 100, 0),
    ]);
    expect(info.sujetaNoSujeta.Sujeta).toEqual({
      Exenta: { DetalleExenta: [{ BaseImponible: 100, CausaExencion: 'E1' }] },
    });
  });

  test('a surcharge attaches to the last IVA detail, or is ignored', () => {
    const info = buildTaxDetailsInfo([
      value(key(), 4000, 840),
      value(key({ l10nEsType: 'recargo', appliedTaxAmount: 5.2 }), 4000, 63),
    ]);
    expect(info.sujetaNoSujeta.Sujeta?.NoExenta?.DesgloseIVA.DetalleIVA[0]).toEqual({
      TipoImpositivo: 21,
      BaseImponible: 4000,
      CuotaRepercutida: 840,
      CuotaRecargoEquivalencia: 63,
      TipoRecargoEquivalencia: 5.2,
    });
    const noDetail = buildTaxDetailsInfo([value(key({ l10nEsType: 'recargo' }), 4000, 63)]);
    expect(noDetail.sujetaNoSujeta).toEqual({});
  });

  test('not-subject amounts accumulate by kind', () => {
    const info = buildTaxDetailsInfo([
      value(key({ l10nEsType: 'no_sujeto' }), 100, 0),
      value(key({ l10nEsType: 'no_sujeto' }), 50.5, 0),
      value(key({ l10nEsType: 'no_sujeto_loc' }), 200, 0),
    ]);
    expect(info.sujetaNoSujeta.NoSujeta).toEqual({
      ImportePorArticulos7_14_Otros: 150.5,
      ImporteTAIReglasLocalizacion: 200,
    });
  });

  test('a refund negates every amount', () => {
    const info = buildTaxDetailsInfo([value(key({ isRefund: true }), 100, 21)]);
    expect(info.sujetaNoSujeta.Sujeta?.NoExenta?.DesgloseIVA.DetalleIVA[0]).toEqual({
      TipoImpositivo: 21,
      BaseImponible: -100,
      CuotaRepercutida: -21,
    });
  });

  test('amounts are rounded HALF-UP to two decimals', () => {
    const info = buildTaxDetailsInfo([value(key(), 10.005, 0.005)]);
    expect(info.sujetaNoSujeta.Sujeta?.NoExenta?.DesgloseIVA.DetalleIVA[0]).toEqual({
      TipoImpositivo: 21,
      BaseImponible: 10.01,
      CuotaRepercutida: 0.01,
    });
  });

  test('a null grouping key is skipped', () => {
    expect(buildTaxDetailsInfo([value(null, 100, 21)])).toEqual({
      sujetaNoSujeta: {},
      sujeto: [],
      sujetoIsp: [],
    });
  });
});

describe('buildImporteDesglose (l10n_es_edi_tbai_document.py:573-694)', () => {
  test('a domestic partner gets DesgloseFactura and the totals', () => {
    const result = buildImporteDesglose({
      valuesList: [value(key(), 4000, 840), value(key({ l10nEsType: 'retencion' }), 4000, -600)],
      totalsBaseAmount: 4000,
      isRefund: false,
      isForeignPartner: false,
    });
    expect(result.invoiceInfo.DesgloseFactura?.S1).toHaveLength(1);
    expect(result.invoiceInfo.DesgloseFactura?.S2).toEqual([]);
    expect(result.invoiceInfo.DesgloseTipoOperacion).toBeUndefined();
    expect(result.totalAmount).toBe(4840);
    expect(result.totalRetention).toBe(-600);
  });

  test('a foreign partner splits by tax scope', () => {
    const result = buildImporteDesglose({
      valuesList: [
        value(key({ taxScope: 'service' }), 100, 21),
        value(key({ taxScope: 'consu' }), 200, 42),
        value(key({ taxScope: null }), 300, 63),
      ],
      totalsBaseAmount: 600,
      isRefund: false,
      isForeignPartner: true,
    });
    expect(result.invoiceInfo.DesgloseFactura).toBeUndefined();
    expect(result.invoiceInfo.DesgloseTipoOperacion?.PrestacionServicios?.S1).toHaveLength(1);
    expect(result.invoiceInfo.DesgloseTipoOperacion?.Entrega?.S1).toHaveLength(1);
    expect(result.totalAmount).toBe(726);
  });

  test('a foreign partner without a known scope gets no branch', () => {
    const result = buildImporteDesglose({
      valuesList: [value(key({ taxScope: null }), 100, 21)],
      totalsBaseAmount: 100,
      isRefund: false,
      isForeignPartner: true,
    });
    expect(result.invoiceInfo).toEqual({});
    expect(result.totalAmount).toBe(121);
  });

  test('a refund negates the totals', () => {
    const result = buildImporteDesglose({
      valuesList: [
        value(key({ isRefund: true }), 4000, 840),
        value(key({ l10nEsType: 'retencion', isRefund: true }), 4000, -600),
      ],
      totalsBaseAmount: 4000,
      isRefund: true,
      isForeignPartner: false,
    });
    expect(result.totalAmount).toBe(-4840);
    expect(result.totalRetention).toBe(600);
  });
});
