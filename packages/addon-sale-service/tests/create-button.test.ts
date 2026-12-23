// Odoo 20 source: odoo-old/addons/sale_service/static/src/components/
// so_line_create_button/so_line_create_button.js (pinned 67611077d3ee),
// openSalesOrderDialog and its onRecordSaved callback.
import { describe, expect, test } from 'bun:test';

import {
  planSalesOrderDialog,
  planServiceLineLink,
  SALES_ORDER_DIALOG_MODEL,
  SALES_ORDER_DIALOG_TITLE,
} from '../index';

describe('planSalesOrderDialog (openSalesOrderDialog, :22-43)', () => {
  test('the dialog title and model are the component values', () => {
    expect(SALES_ORDER_DIALOG_TITLE).toBe('Create Sales Order');
    expect(SALES_ORDER_DIALOG_MODEL).toBe('sale.order');
  });

  test('the context is spread and the dialog keys are set', () => {
    expect(
      planSalesOrderDialog({
        context: { default_partner_id: 7, so_form_view_ref: 'sale.view_order_form' },
        activeCompanyId: 1,
        userId: 2,
      }),
    ).toEqual({
      title: 'Create Sales Order',
      resModel: 'sale.order',
      context: {
        default_partner_id: 7,
        so_form_view_ref: 'sale.view_order_form',
        form_view_ref: 'sale.view_order_form',
        default_company_id: 1,
        default_user_id: 2,
        hide_pdf_quote_builder: true,
      },
    });
  });

  test('the context company wins when truthy', () => {
    const plan = planSalesOrderDialog({
      context: { default_company_id: 9 },
      activeCompanyId: 1,
      userId: 2,
    });
    expect(plan.context.default_company_id).toBe(9);
  });

  test('a falsy context company falls back to the active company', () => {
    for (const value of [0, '', null, undefined, false]) {
      const plan = planSalesOrderDialog({
        context: { default_company_id: value },
        activeCompanyId: 1,
        userId: 2,
      });
      expect(plan.context.default_company_id).toBe(1);
    }
  });

  test('the user overrides any context user and the quote builder is hidden', () => {
    const plan = planSalesOrderDialog({
      context: { default_user_id: 8, hide_pdf_quote_builder: false },
      activeCompanyId: 1,
      userId: 2,
    });
    expect(plan.context.default_user_id).toBe(2);
    expect(plan.context.hide_pdf_quote_builder).toBe(true);
  });

  test('a missing so_form_view_ref is carried as undefined, like the JS spread', () => {
    const plan = planSalesOrderDialog({ context: {}, activeCompanyId: 1, userId: 2 });
    expect('form_view_ref' in plan.context).toBe(true);
    expect(plan.context.form_view_ref).toBeUndefined();
  });
});

describe('planServiceLineLink (onRecordSaved, :34-41)', () => {
  test('the first service line id becomes the sale_line_id', () => {
    expect(planServiceLineLink([31, 32])).toEqual({ sale_line_id: { id: 31 } });
  });

  test('an empty result normalizes the JS undefined id to null', () => {
    expect(planServiceLineLink([])).toEqual({ sale_line_id: { id: null } });
  });
});
