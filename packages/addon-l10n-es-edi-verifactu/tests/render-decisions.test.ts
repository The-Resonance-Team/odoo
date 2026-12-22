import { describe, expect, test } from 'bun:test';

import { renderMonetaryAmounts, renderPreviousSubmissions } from '../index';
import { detail, taxDetails, taxKey } from './fixtures';

describe('renderPreviousSubmissions (verifactu_document.py:716-750)', () => {
  test('a new submission is neither a subsanación nor a prior rejection', () => {
    expect(
      renderPreviousSubmissions({
        cancellation: false,
        verifactuState: null,
        rejectedBefore: false,
      }),
    ).toEqual({ Subsanacion: 'N', RechazoPrevio: null });
  });

  test('a rejected submission marks the subsanación', () => {
    expect(
      renderPreviousSubmissions({
        cancellation: false,
        verifactuState: 'rejected',
        rejectedBefore: true,
      }),
    ).toEqual({ Subsanacion: 'S', RechazoPrevio: 'X' });
  });

  test('a cancellation says whether the AEAT knew the record and whether it was rejected', () => {
    expect(
      renderPreviousSubmissions({
        cancellation: true,
        verifactuState: 'accepted',
        rejectedBefore: false,
      }),
    ).toEqual({ SinRegistroPrevio: 'N', RechazoPrevio: 'N' });
    expect(
      renderPreviousSubmissions({ cancellation: true, verifactuState: null, rejectedBefore: true }),
    ).toEqual({ SinRegistroPrevio: 'S', RechazoPrevio: 'S' });
    expect(
      renderPreviousSubmissions({
        cancellation: true,
        verifactuState: 'registered_with_errors',
        rejectedBefore: false,
      }),
    ).toEqual({ SinRegistroPrevio: 'N', RechazoPrevio: 'N' });
  });
});

describe('renderMonetaryAmounts documents totals (verifactu_document.py:752-871)', () => {
  test('no-subject tax amounts are excluded from both totals', () => {
    const noSujeto = detail(taxKey({ amount: 0, l10nEsType: 'no_sujeto' }), 10, 0);
    const rendered = renderMonetaryAmounts({
      cancellation: false,
      sign: 1,
      l10nEsApplicability: '01',
      taxDetails: taxDetails([detail(taxKey({ amount: 21 }), 100, 21), noSujeto]),
    });
    // The no-subject line still contributes its base (10) to ImporteTotal.
    expect(rendered.CuotaTotal).toBe('21.00');
    expect(rendered.ImporteTotal).toBe('131.00');
  });

  test('the sign of a refund applies to the amounts', () => {
    const rendered = renderMonetaryAmounts({
      cancellation: false,
      sign: -1,
      l10nEsApplicability: '01',
      taxDetails: taxDetails([detail(taxKey({ amount: 21 }), 100, 21)]),
    });
    expect(rendered.CuotaTotal).toBe('-21.00');
    expect(rendered.ImporteTotal).toBe('-121.00');
  });

  test('Macrodato from 100000000', () => {
    const rendered = renderMonetaryAmounts({
      cancellation: false,
      sign: 1,
      l10nEsApplicability: '01',
      taxDetails: taxDetails([detail(taxKey({ amount: 21 }), 100000000, 0)]),
    });
    expect(rendered.Macrodato).toBe('S');
    const below = renderMonetaryAmounts({
      cancellation: false,
      sign: 1,
      l10nEsApplicability: '01',
      taxDetails: taxDetails([detail(taxKey({ amount: 21 }), 100000000, -1)]),
    });
    expect(below.Macrodato).toBeNull();
  });

  test('N1/N2 zero fields are dropped only for IVA', () => {
    const noSujetoLoc = detail(taxKey({ amount: 0, l10nEsType: 'no_sujeto_loc' }), 10, 0);
    const iva = renderMonetaryAmounts({
      cancellation: false,
      sign: 1,
      l10nEsApplicability: '01',
      taxDetails: taxDetails([noSujetoLoc]),
    });
    expect(iva.Desglose?.DetalleDesglose[0]).toEqual({
      Impuesto: '01',
      ClaveRegimen: '01',
      CalificacionOperacion: 'N2',
      // Odoo's raw dict has OperacionExenta: False; the record-level filter drops it.
      OperacionExenta: undefined,
      TipoImpositivo: null,
      BaseImponibleOimporteNoSujeto: '10.00',
      CuotaRepercutida: null,
      TipoRecargoEquivalencia: null,
      CuotaRecargoEquivalencia: null,
    });
    const igic = renderMonetaryAmounts({
      cancellation: false,
      sign: 1,
      l10nEsApplicability: '03',
      taxDetails: taxDetails([noSujetoLoc]),
    });
    expect(igic.Desglose?.DetalleDesglose[0]?.TipoImpositivo).toBe('0.00');
  });

  test('an ISP tax reports S2 with explicit zeros', () => {
    const rendered = renderMonetaryAmounts({
      cancellation: false,
      sign: 1,
      l10nEsApplicability: '01',
      taxDetails: taxDetails([detail(taxKey({ amount: 0, l10nEsType: 'sujeto_isp' }), 1, 0)]),
    });
    expect(rendered.Desglose?.DetalleDesglose[0]).toMatchObject({
      CalificacionOperacion: 'S2',
      TipoImpositivo: '0.00',
      CuotaRepercutida: '0.00',
    });
  });

  test('a cancellation renders nothing', () => {
    expect(
      renderMonetaryAmounts({
        cancellation: true,
        sign: 1,
        l10nEsApplicability: '01',
        taxDetails: taxDetails([]),
      }),
    ).toEqual({});
  });
});
