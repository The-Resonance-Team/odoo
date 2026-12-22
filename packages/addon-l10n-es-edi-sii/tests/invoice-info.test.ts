import { describe, expect, test } from 'bun:test';

import { bePartner, company, esPartner, invoice, line, tax } from './fixtures';

import { invoiceInfo } from '../index';
import type { SiiTax } from '../index';

/** A reverse-charge tax: a +100% tax line and its -100% counterpart, like Odoo's ISP taxes. */
const reverseChargeTax = (values: {
  id: number;
  amount: number;
  l10nEsType: SiiTax['l10nEsType'];
}): SiiTax =>
  tax({
    ...values,
    repartitionLines: [
      {
        id: values.id * 10 + 1,
        factorPercent: 100,
        repartitionType: 'base',
        documentType: 'invoice',
      },
      {
        id: values.id * 10 + 2,
        factorPercent: 100,
        repartitionType: 'tax',
        documentType: 'invoice',
      },
      {
        id: values.id * 10 + 3,
        factorPercent: -100,
        repartitionType: 'tax',
        documentType: 'invoice',
      },
    ],
  });

const iva10 = tax({ id: 1, amount: 10, l10nEsType: 'sujeto', taxScope: 'consu' });
const iva21s = tax({ id: 2, amount: 21, l10nEsType: 'sujeto', taxScope: 'service' });
const iva0ns = tax({ id: 3, amount: 0, l10nEsType: 'ignore' });
const pIva10 = tax({ id: 4, amount: 10, l10nEsType: 'sujeto', taxScope: 'consu' });
const pIva21Isp = reverseChargeTax({ id: 5, amount: 21, l10nEsType: 'sujeto_isp' });
const irpf1 = tax({ id: 6, amount: -1, l10nEsType: 'retencion' });

describe('invoiceInfo', () => {
  test('test_010: customer invoice with goods and an ignore tax', () => {
    const result = invoiceInfo(
      invoice({
        commercialPartner: esPartner(),
        lines: [line(1, 100, [iva10]), line(2, 200, [iva0ns])],
      }),
    );
    expect(result).toEqual({
      PeriodoLiquidacion: { Ejercicio: '2019', Periodo: '01' },
      IDFactura: {
        IDEmisorFactura: { NIF: '59962470K' },
        NumSerieFacturaEmisor: 'INV/2019/00001',
        FechaExpedicionFacturaEmisor: '01-01-2019',
      },
      FacturaExpedida: {
        TipoFactura: 'F1',
        ClaveRegimenEspecialOTrascendencia: '01',
        DescripcionOperacion: 'manual',
        Contraparte: { NIF: 'F35999705', NombreRazon: 'partner_b' },
        TipoDesglose: {
          DesgloseFactura: {
            Sujeta: {
              NoExenta: {
                TipoNoExenta: 'S1',
                DesgloseIVA: {
                  DetalleIVA: [{ TipoImpositivo: 10, BaseImponible: 100, CuotaRepercutida: 10 }],
                },
              },
            },
          },
        },
        ImporteTotal: 110,
      },
    });
  });

  test('test_020: the ignore tax line is not reported at all', () => {
    const result = invoiceInfo(
      invoice({
        commercialPartner: esPartner(),
        lines: [line(1, 100, [iva10]), line(2, 200, [iva0ns])],
      }),
    );
    expect(result.FacturaExpedida?.TipoDesglose?.DesgloseFactura).toEqual({
      Sujeta: {
        NoExenta: {
          TipoNoExenta: 'S1',
          DesgloseIVA: {
            DetalleIVA: [{ TipoImpositivo: 10, BaseImponible: 100, CuotaRepercutida: 10 }],
          },
        },
      },
    });
    expect(result.FacturaExpedida?.ImporteTotal).toBe(110);
  });

  test('test_040: customer refund splits services and goods with negative amounts', () => {
    const result = invoiceInfo(
      invoice({
        name: 'RINV/2019/00001',
        moveType: 'out_refund',
        l10nEsInvoiceType: 'R1',
        commercialPartner: bePartner(),
        lines: [line(1, 100, [iva10]), line(2, 100, [iva10]), line(3, 200, [iva21s])],
      }),
    );
    expect(result).toEqual({
      IDFactura: {
        IDEmisorFactura: { NIF: '59962470K' },
        NumSerieFacturaEmisor: 'RINV/2019/00001',
        FechaExpedicionFacturaEmisor: '01-01-2019',
      },
      PeriodoLiquidacion: { Ejercicio: '2019', Periodo: '01' },
      FacturaExpedida: {
        TipoFactura: 'R1',
        TipoRectificativa: 'I',
        ClaveRegimenEspecialOTrascendencia: '01',
        DescripcionOperacion: 'manual',
        TipoDesglose: {
          DesgloseTipoOperacion: {
            PrestacionServicios: {
              Sujeta: {
                NoExenta: {
                  TipoNoExenta: 'S1',
                  DesgloseIVA: {
                    DetalleIVA: [
                      { TipoImpositivo: 21, BaseImponible: -200, CuotaRepercutida: -42 },
                    ],
                  },
                },
              },
            },
            Entrega: {
              Sujeta: {
                NoExenta: {
                  TipoNoExenta: 'S1',
                  DesgloseIVA: {
                    DetalleIVA: [
                      { TipoImpositivo: 10, BaseImponible: -200, CuotaRepercutida: -20 },
                    ],
                  },
                },
              },
            },
          },
        },
        ImporteTotal: -462,
        Contraparte: { IDOtro: { ID: 'BE0477472701', IDType: '02' }, NombreRazon: 'partner_a' },
      },
    });
  });

  test('test_100: vendor refund reports negative deductible amounts', () => {
    const result = invoiceInfo(
      invoice({
        moveType: 'in_refund',
        l10nEsInvoiceType: 'R4',
        ref: 'sup0001',
        l10nEsRegistrationDate: '2019-01-02',
        commercialPartner: esPartner(),
        amountTotalSigned: 110,
        lines: [line(1, 100, [pIva10])],
      }),
    );
    expect(result).toEqual({
      IDFactura: {
        FechaExpedicionFacturaEmisor: '01-01-2019',
        NumSerieFacturaEmisor: 'sup0001',
        IDEmisorFactura: { NIF: 'F35999705', NombreRazon: 'partner_b' },
      },
      FacturaRecibida: {
        TipoFactura: 'R4',
        TipoRectificativa: 'I',
        Contraparte: { NombreRazon: 'partner_b', NIF: 'F35999705' },
        DescripcionOperacion: 'manual',
        ClaveRegimenEspecialOTrascendencia: '01',
        ImporteTotal: -110,
        FechaRegContable: '02-01-2019',
        DesgloseFactura: {
          DesgloseIVA: {
            DetalleIVA: [{ BaseImponible: -100, CuotaSoportada: -10, TipoImpositivo: 10 }],
          },
        },
        CuotaDeducible: -10,
      },
      PeriodoLiquidacion: { Periodo: '01', Ejercicio: '2019' },
    });
  });

  test('test_120: reverse-charge vendor bill reports InversionSujetoPasivo', () => {
    const result = invoiceInfo(
      invoice({
        moveType: 'in_invoice',
        ref: 'sup0001',
        l10nEsRegistrationDate: '2019-01-02',
        commercialPartner: esPartner(),
        amountTotalSigned: -100,
        lines: [line(1, 100, [pIva21Isp])],
      }),
    );
    expect(result).toEqual({
      IDFactura: {
        FechaExpedicionFacturaEmisor: '01-01-2019',
        NumSerieFacturaEmisor: 'sup0001',
        IDEmisorFactura: { NIF: 'F35999705', NombreRazon: 'partner_b' },
      },
      FacturaRecibida: {
        TipoFactura: 'F1',
        Contraparte: { NombreRazon: 'partner_b', NIF: 'F35999705' },
        DescripcionOperacion: 'manual',
        ClaveRegimenEspecialOTrascendencia: '01',
        ImporteTotal: 100,
        FechaRegContable: '02-01-2019',
        DesgloseFactura: {
          InversionSujetoPasivo: {
            DetalleIVA: [{ BaseImponible: 100, CuotaSoportada: 21, TipoImpositivo: 21 }],
          },
        },
        CuotaDeducible: 21,
      },
      PeriodoLiquidacion: { Periodo: '01', Ejercicio: '2019' },
    });
  });

  test('test_140: retention does not change the customer invoice total', () => {
    const result = invoiceInfo(
      invoice({
        commercialPartner: esPartner(),
        lines: [line(1, 100, [iva10, irpf1])],
      }),
    );
    expect(result.FacturaExpedida?.TipoDesglose?.DesgloseFactura).toEqual({
      Sujeta: {
        NoExenta: {
          TipoNoExenta: 'S1',
          DesgloseIVA: {
            DetalleIVA: [{ TipoImpositivo: 10, BaseImponible: 100, CuotaRepercutida: 10 }],
          },
        },
      },
    });
    expect(result.FacturaExpedida?.ImporteTotal).toBe(110);
  });

  test('a simplified invoice omits the counterparty', () => {
    const result = invoiceInfo(
      invoice({
        l10nEsInvoiceType: 'F2',
        commercialPartner: bePartner({ vat: null, hasVat: false }),
        lines: [line(1, 100, [iva10])],
      }),
    );
    expect(result.FacturaExpedida?.Contraparte).toBeUndefined();
  });

  test('defaults the registration date to the accounting date', () => {
    const result = invoiceInfo(
      invoice({ moveType: 'in_invoice', ref: 'sup0001', commercialPartner: esPartner() }),
    );
    expect(result.FacturaRecibida?.FechaRegContable).toBe('01-01-2019');
    expect(company().taxAgency).toBe('bizkaia');
  });
});
