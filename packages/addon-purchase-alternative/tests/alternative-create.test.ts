import { describe, expect, test } from 'bun:test';

import {
  COPY_PRODUCTS_DEFAULT,
  buildAlternativeCreateAction,
  computeAlternativeCreateContext,
  computeAlternativeLineValues,
  computeAlternativeOrderValues,
  computePurchaseWarnMsg,
  groupSupplierTemplateIdsByPartner,
} from '../index';

import type { AlternativeOriginLine } from '../index';

// Odoo 20 source:
// odoo-old/addons/purchase_alternative/wizard/purchase_alternative_create.py
// (pinned 67611077d3ee), lines cited per describe. Odoo cases:
// addons/purchase_alternative/tests/test_purchase_alternative.py.

const originLine = (overrides: Partial<AlternativeOriginLine> = {}): AlternativeOriginLine => ({
  productId: 10,
  productTmplId: 100,
  productQty: 2,
  uomId: 1,
  displayType: null,
  analyticDistribution: null,
  name: 'Product line',
  ...overrides,
});

describe('groupSupplierTemplateIdsByPartner (_get_alternative_values, :64-72)', () => {
  // test_alternative_purchase_orders_with_vendor_specific_details: only
  // sellers with a code or name describe the product.
  test('groups templates per vendor, skipping sellers without code or name', () => {
    const grouped = groupSupplierTemplateIdsByPartner([
      { partnerId: 1, productTmplId: 100, productCode: 'A', productName: null },
      { partnerId: 1, productTmplId: 101, productCode: null, productName: 'Name' },
      { partnerId: 2, productTmplId: 102, productCode: null, productName: null },
    ]);
    expect([...grouped.keys()]).toEqual([1]);
    expect([...grouped.get(1)!]).toEqual([100, 101]);
  });

  test('no seller leaves an empty map', () => {
    expect(groupSupplierTemplateIdsByPartner([]).size).toBe(0);
  });
});

describe('computeAlternativeLineValues (_get_alternative_line_value, :89-99)', () => {
  test('a described product line does not copy the name', () => {
    const values = computeAlternativeLineValues(originLine(), new Set([100]));
    expect(values).toEqual({
      product_id: 10,
      product_qty: 2,
      uom_id: 1,
      display_type: null,
      analytic_distribution: null,
    });
    expect('name' in values).toBe(false);
  });

  // test_alternative_purchase_orders_with_vendor_specific_details case 4:
  // a vendor without a description keeps the origin description.
  test('an undescribed product line copies the name', () => {
    expect(computeAlternativeLineValues(originLine(), new Set([101])).name).toBe('Product line');
  });

  test('section and note lines always copy the name', () => {
    for (const displayType of ['line_section', 'line_subsection', 'line_note']) {
      expect(
        computeAlternativeLineValues(originLine({ displayType, name: 'Section' }), new Set([100]))
          .name,
      ).toBe('Section');
    }
  });
});

describe('computeAlternativeOrderValues (_get_alternative_values, :58-87)', () => {
  const partners = [
    { id: 1, purchaseCurrencyId: 3, supplierPaymentTermId: 4 },
    { id: 2, purchaseCurrencyId: null, supplierPaymentTermId: null },
  ];
  const origin = {
    dateOrder: '2026-12-24 10:00:00',
    userId: 5,
    destAddressId: 6,
    origin: 'PO0001',
    orderLines: [originLine()],
  };
  const base = {
    partners,
    origin,
    copyProducts: true,
    companyCurrencyId: 9,
    describedTemplateIdsByPartner: new Map([[1, new Set([100])]]),
  };

  // test_create_alternatives_for_multiple_vendors: one PO per vendor.
  test('builds one value per partner with the vendor purchase settings', () => {
    const values = computeAlternativeOrderValues(base);
    expect(values).toHaveLength(2);
    expect(values[0]).toEqual({
      date_order: '2026-12-24 10:00:00',
      partner_id: 1,
      user_id: 5,
      dest_address_id: 6,
      origin: 'PO0001',
      currency_id: 3,
      payment_term_id: 4,
      order_line: [
        {
          product_id: 10,
          product_qty: 2,
          uom_id: 1,
          display_type: null,
          analytic_distribution: null,
        },
      ],
    });
    // test_alternative_purchase_vendor_currency: no vendor currency falls
    // back to the company currency. test_payment_terms: no term stays null.
    expect(values[1]).toEqual({
      date_order: '2026-12-24 10:00:00',
      partner_id: 2,
      user_id: 5,
      dest_address_id: 6,
      origin: 'PO0001',
      currency_id: 9,
      payment_term_id: null,
      order_line: [
        {
          product_id: 10,
          product_qty: 2,
          uom_id: 1,
          display_type: null,
          analytic_distribution: null,
          name: 'Product line',
        },
      ],
    });
  });

  // test_11_alternative_po_from_po_with_requisition_id: no requisition is set.
  test('never emits a requisition id', () => {
    const [values] = computeAlternativeOrderValues(base);
    expect('requisition_id' in values!).toBe(false);
  });

  test('copy_products false copies no line', () => {
    const [values] = computeAlternativeOrderValues({ ...base, copyProducts: false });
    expect('order_line' in values!).toBe(false);
  });

  test('no origin keeps the defaults null', () => {
    const [values] = computeAlternativeOrderValues({ ...base, origin: null });
    expect(values).toEqual({
      date_order: null,
      partner_id: 1,
      user_id: null,
      dest_address_id: null,
      origin: null,
      currency_id: 3,
      payment_term_id: 4,
    });
  });
});

describe('computePurchaseWarnMsg (_compute_purchase_warn_msg, :24-39)', () => {
  const partner = (overrides = {}) => ({
    name: 'Vendor',
    warningMessage: null,
    parent: null,
    ...overrides,
  });
  const line = { productName: 'Pedal Bin', warningMessage: 'Product warning' };
  const base = {
    hasWarningGroup: true,
    partners: [partner()],
    copyProducts: true,
    originLines: [line],
  };

  test('a user outside the warning group gets no message', () => {
    expect(computePurchaseWarnMsg({ ...base, hasWarningGroup: false })).toBe('');
  });

  test('a partner warning is formatted', () => {
    expect(
      computePurchaseWarnMsg({
        ...base,
        partners: [partner({ warningMessage: 'Partner warning' })],
      }),
    ).toBe('Warning for Vendor:\nPartner warning\nWarning for Pedal Bin:\nProduct warning\n');
  });

  test('a partner without warning falls back to its company', () => {
    expect(
      computePurchaseWarnMsg({
        ...base,
        partners: [
          partner({
            parent: { name: 'Company', warningMessage: 'Company warning' },
          }),
        ],
      }),
    ).toBe('Warning for Company:\nCompany warning\nWarning for Pedal Bin:\nProduct warning\n');
  });

  // Faithful quirk: the product loop sits inside the partner loop.
  test('product warnings repeat for every partner', () => {
    expect(
      computePurchaseWarnMsg({ ...base, partners: [partner(), partner({ name: 'Vendor 2' })] }),
    ).toBe('Warning for Pedal Bin:\nProduct warning\nWarning for Pedal Bin:\nProduct warning\n');
  });

  test('no partner shows no product warning', () => {
    expect(computePurchaseWarnMsg({ ...base, partners: [] })).toBe('');
  });

  test('copy_products false shows no product warning', () => {
    expect(computePurchaseWarnMsg({ ...base, copyProducts: false })).toBe('');
  });

  test('a later partner warning replaces the earlier one', () => {
    expect(
      computePurchaseWarnMsg({
        ...base,
        originLines: [],
        partners: [
          partner({ warningMessage: 'First' }),
          partner({ name: 'Second', warningMessage: 'Second' }),
        ],
      }),
    ).toBe('Warning for Second:\nSecond\n');
  });
});

describe('create action and defaults (:20, :41-56)', () => {
  test('copy products defaults to true', () => {
    expect(COPY_PRODUCTS_DEFAULT).toBe(true);
  });

  // test_07: one alternative opens its form.
  test('one alternative opens its form', () => {
    expect(buildAlternativeCreateAction([5])).toEqual({
      type: 'ir.actions.act_window',
      viewMode: 'form',
      resModel: 'purchase.order',
      resId: 5,
    });
  });

  test('several alternatives open the filtered list', () => {
    expect(buildAlternativeCreateAction([5, 6])).toEqual({
      type: 'ir.actions.act_window',
      viewMode: 'list,kanban,form,calendar',
      resModel: 'purchase.order',
      name: 'Alternative Purchase Orders',
      domain: [['id', 'in', [5, 6]]],
    });
  });

  test('the create context clears the default requisition', () => {
    expect(computeAlternativeCreateContext(7)).toEqual({
      origin_po_id: 7,
      default_requisition_id: false,
    });
  });
});
