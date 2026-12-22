import { describe, expect, test } from 'bun:test';

import {
  boeWizardAction,
  checkValidBoeMoves,
  isBoeEligible,
  moveDefaults,
  OVERSEAS_GST_TREATMENT,
  PURCHASE_TAX_DOMAIN,
  pickingDomain,
  selectValidPickingIds,
  type BoeMove,
} from '@odoo/addon-l10n-in-boe';

function makeMove(overrides: Partial<BoeMove> = {}): BoeMove {
  return {
    id: 1,
    companyId: 1,
    companyCurrencyId: 1,
    commercialPartnerId: 2,
    currencyId: 3,
    moveType: 'in_invoice',
    state: 'posted',
    gstTreatment: OVERSEAS_GST_TREATMENT,
    shippingBillNumber: null,
    shippingBillDate: null,
    shippingPortCodeId: null,
    ...overrides,
  };
}

describe('isBoeEligible', () => {
  test('needs a posted vendor bill with an Overseas GST treatment', () => {
    expect(isBoeEligible(makeMove())).toBe(true);
    expect(isBoeEligible(makeMove({ moveType: 'out_invoice' }))).toBe(false);
    expect(isBoeEligible(makeMove({ state: 'draft' }))).toBe(false);
    expect(isBoeEligible(makeMove({ gstTreatment: 'regular' }))).toBe(false);
    expect(isBoeEligible(makeMove({ gstTreatment: null }))).toBe(false);
  });
});

describe('boeWizardAction', () => {
  test('prefills from the first move with a shipping bill number, keeping all move ids', () => {
    const action = boeWizardAction([
      makeMove({ id: 1 }),
      makeMove({
        id: 2,
        shippingBillNumber: 'BOE12345',
        shippingBillDate: '2026-01-15',
        shippingPortCodeId: 7,
      }),
      makeMove({ id: 3, shippingBillNumber: 'BOE999', shippingPortCodeId: 8 }),
    ]);
    expect(action).toEqual({
      type: 'ir.actions.act_window',
      name: 'Create Bill Of Entry',
      resModel: 'l10n_in.boe.wizard',
      viewMode: 'form',
      target: 'new',
      context: {
        default_move_ids: [1, 2, 3],
        default_l10n_in_shipping_bill_number: 'BOE12345',
        default_l10n_in_shipping_bill_date: '2026-01-15',
        default_l10n_in_shipping_port_code_id: 7,
      },
    });
  });

  test('no move with a shipping bill leaves the three defaults empty', () => {
    const action = boeWizardAction([makeMove({ id: 4 })]);
    expect(action.context).toEqual({
      default_move_ids: [4],
      default_l10n_in_shipping_bill_number: null,
      default_l10n_in_shipping_bill_date: null,
      default_l10n_in_shipping_port_code_id: null,
    });
    expect(boeWizardAction([]).context.default_move_ids).toEqual([]);
  });
});

describe('checkValidBoeMoves', () => {
  test('one company, vendor, currency and overseas posted bills pass', () => {
    expect(checkValidBoeMoves([makeMove({ id: 1 }), makeMove({ id: 2 })])).toBeNull();
    expect(checkValidBoeMoves([])).toBeNull();
  });

  test('reports the first failing check in Odoo order', () => {
    expect(checkValidBoeMoves([makeMove(), makeMove({ companyId: 2 })])).toBe(
      'All selected records must belong to the same company to create a Bill of Entry.',
    );
    expect(checkValidBoeMoves([makeMove(), makeMove({ commercialPartnerId: 9 })])).toBe(
      'All selected records must belong to the same vendor to create a Bill of Entry.',
    );
    expect(checkValidBoeMoves([makeMove(), makeMove({ currencyId: 9 })])).toBe(
      'All selected records must have same document currency to create a Bill of Entry.',
    );
    expect(
      checkValidBoeMoves([makeMove({ state: 'draft', companyId: 2 }), makeMove({ currencyId: 9 })]),
    ).toBe('All selected records must belong to the same company to create a Bill of Entry.');
  });

  test('rejects non vendor bills, unposted bills and other GST treatments', () => {
    const message =
      "You can only create a Bill of Entry for posted Vendor Bills with an 'Overseas' GST Treatment.";
    expect(checkValidBoeMoves([makeMove({ moveType: 'out_invoice' })])).toBe(message);
    expect(checkValidBoeMoves([makeMove({ state: 'draft' })])).toBe(message);
    expect(checkValidBoeMoves([makeMove({ gstTreatment: 'deemed_export' })])).toBe(message);
  });
});

describe('moveDefaults', () => {
  test('takes the first move values; no move is empty', () => {
    expect(
      moveDefaults([makeMove({ companyCurrencyId: 11, currencyId: 12, commercialPartnerId: 13 })]),
    ).toEqual({ companyCurrencyId: 11, currencyId: 12, sourcePartnerId: 13 });
    expect(moveDefaults([])).toEqual({
      companyCurrencyId: null,
      currencyId: null,
      sourcePartnerId: null,
    });
  });
});

describe('selectValidPickingIds', () => {
  const picking = (
    id: number,
    purchaseOrderId: number | null,
    state: string,
    code: string | null,
  ) => ({
    id,
    purchaseOrderId,
    state,
    pickingTypeCode: code,
  });

  test('keeps done incoming transfers of the invoice lines purchase orders', () => {
    const invoiceLines = [
      { purchaseOrderId: 10 },
      { purchaseOrderId: 10 },
      { purchaseOrderId: 20 },
    ];
    const pickings = [
      picking(1, 10, 'done', 'incoming'),
      picking(2, 10, 'done', 'outgoing'),
      picking(3, 10, 'draft', 'incoming'),
      picking(4, 30, 'done', 'incoming'),
      picking(5, 20, 'done', 'incoming'),
    ];
    expect(selectValidPickingIds(invoiceLines, pickings)).toEqual([1, 5]);
    expect(selectValidPickingIds([], pickings)).toEqual([]);
    expect(selectValidPickingIds([{ purchaseOrderId: null }], pickings)).toEqual([]);
    expect(selectValidPickingIds(invoiceLines, [picking(6, 10, 'done', null)])).toEqual([]);
  });
});

describe('domains', () => {
  test('the picking domain uses the commercial partner id', () => {
    expect(pickingDomain(2)).toEqual([
      ['state', '=', 'done'],
      ['picking_type_id.code', '=', 'incoming'],
      ['partner_id.commercial_partner_id', '=', 2],
    ]);
    expect(pickingDomain(null)[2]).toEqual(['partner_id.commercial_partner_id', '=', false]);
  });

  test('wizard line taxes are purchase taxes', () => {
    expect(PURCHASE_TAX_DOMAIN).toEqual([['type_tax_use', '=', 'purchase']]);
  });
});
