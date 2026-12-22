// Window actions opened from Declarations of Intent and their documents.
//
// Sources: odoo-old/addons/l10n_it_edi_doi/models/declaration_of_intent.py
// :287-313, models/res_partner.py:16-28, models/account_move.py:202-210 and
// models/sale_order.py:202-210. The `env.ref` view lookups are inputs here.

import type { DoiDomainItem } from './types';

/** A reduced `ir.actions.act_window` payload. */
export interface DoiWindowAction {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly res_model: string;
  readonly view_mode?: string;
  readonly res_id?: number;
  readonly domain?: readonly DoiDomainItem[];
  readonly views?: ReadonlyArray<readonly [viewId: number | false, viewType: string]>;
  readonly search_view_id?: readonly [viewId: number];
  readonly context?: Readonly<Record<string, unknown>>;
}

/** `action_open_sale_order_ids` (declaration_of_intent.py:287-299). */
export function declarationSaleOrdersAction(input: {
  readonly displayName: string;
  readonly saleOrderIds: readonly number[];
  readonly quotationTreeViewId: number;
  readonly searchViewId: number;
}): DoiWindowAction {
  return {
    name: `Sales Orders using Declaration of Intent ${input.displayName}`,
    type: 'ir.actions.act_window',
    res_model: 'sale.order',
    domain: [['id', 'in', input.saleOrderIds]],
    views: [
      [input.quotationTreeViewId, 'list'],
      [false, 'form'],
    ],
    search_view_id: [input.searchViewId],
    context: { search_default_sales: 1 },
  };
}

/** `action_open_invoice_ids` (declaration_of_intent.py:301-313). */
export function declarationInvoicesAction(input: {
  readonly displayName: string;
  readonly invoiceIds: readonly number[];
  readonly moveTreeViewId: number;
  readonly searchViewId: number;
}): DoiWindowAction {
  return {
    name: `Invoices using Declaration of Intent ${input.displayName}`,
    type: 'ir.actions.act_window',
    res_model: 'account.move',
    domain: [['id', 'in', input.invoiceIds]],
    views: [
      [input.moveTreeViewId, 'list'],
      [false, 'form'],
    ],
    search_view_id: [input.searchViewId],
    context: { search_default_posted: 1 },
  };
}

/** `l10n_it_edi_doi_action_open_declarations` (res_partner.py:16-28). */
export function partnerDeclarationsAction(input: {
  readonly displayName: string;
  readonly commercialPartnerId: number;
  readonly partnerId: number;
  readonly treeViewId: number;
  readonly formViewId: number;
}): DoiWindowAction {
  return {
    name: `Declaration of Intent of ${input.displayName}`,
    type: 'ir.actions.act_window',
    res_model: 'l10n_it_edi_doi.declaration_of_intent',
    domain: [['partner_id', '=', input.commercialPartnerId]],
    views: [
      [input.treeViewId, 'list'],
      [input.formViewId, 'form'],
    ],
    context: { default_partner_id: input.partnerId },
  };
}

/**
 * `action_open_declaration_of_intent` (account_move.py:202-210 and
 * sale_order.py:202-210): open the linked declaration in a form.
 */
export function documentDeclarationAction(
  displayName: string,
  declarationId: number,
): DoiWindowAction {
  return {
    name: `Declaration of Intent for ${displayName}`,
    type: 'ir.actions.act_window',
    view_mode: 'form',
    res_model: 'l10n_it_edi_doi.declaration_of_intent',
    res_id: declarationId,
  };
}
