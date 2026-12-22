import { describe, expect, test } from 'bun:test';
import {
  declarationInvoicesAction,
  declarationSaleOrdersAction,
  documentDeclarationAction,
  partnerDeclarationsAction,
} from '@odoo/addon-l10n-it-edi-doi';

describe('window actions', () => {
  test('declaration sale orders (declaration_of_intent.py:287-299)', () => {
    expect(
      declarationSaleOrdersAction({
        displayName: 'test 2019-threshold 1000',
        saleOrderIds: [4, 5],
        quotationTreeViewId: 400,
        searchViewId: 401,
      }),
    ).toEqual({
      name: 'Sales Orders using Declaration of Intent test 2019-threshold 1000',
      type: 'ir.actions.act_window',
      res_model: 'sale.order',
      domain: [['id', 'in', [4, 5]]],
      views: [
        [400, 'list'],
        [false, 'form'],
      ],
      search_view_id: [401],
      context: { search_default_sales: 1 },
    });
  });

  test('declaration invoices (declaration_of_intent.py:301-313)', () => {
    expect(
      declarationInvoicesAction({
        displayName: 'test 2019-threshold 1000',
        invoiceIds: [6],
        moveTreeViewId: 500,
        searchViewId: 501,
      }),
    ).toEqual({
      name: 'Invoices using Declaration of Intent test 2019-threshold 1000',
      type: 'ir.actions.act_window',
      res_model: 'account.move',
      domain: [['id', 'in', [6]]],
      views: [
        [500, 'list'],
        [false, 'form'],
      ],
      search_view_id: [501],
      context: { search_default_posted: 1 },
    });
  });

  test('partner declarations (res_partner.py:16-28)', () => {
    expect(
      partnerDeclarationsAction({
        displayName: 'Italian Partner',
        commercialPartnerId: 20,
        partnerId: 21,
        treeViewId: 600,
        formViewId: 601,
      }),
    ).toEqual({
      name: 'Declaration of Intent of Italian Partner',
      type: 'ir.actions.act_window',
      res_model: 'l10n_it_edi_doi.declaration_of_intent',
      domain: [['partner_id', '=', 20]],
      views: [
        [600, 'list'],
        [601, 'form'],
      ],
      context: { default_partner_id: 21 },
    });
  });

  test('document declaration form (account_move.py:202-210, sale_order.py:202-210)', () => {
    expect(documentDeclarationAction('INV/2019/0001', 100)).toEqual({
      name: 'Declaration of Intent for INV/2019/0001',
      type: 'ir.actions.act_window',
      view_mode: 'form',
      res_model: 'l10n_it_edi_doi.declaration_of_intent',
      res_id: 100,
    });
  });
});
