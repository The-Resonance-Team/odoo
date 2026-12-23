// Pure window-action payloads for PoS MyInvois documents.
// Source: odoo-old/addons/l10n_my_edi_pos/models/myinvois_document_pos.py
// The ORM record, `env.ref` and the action dispatch stay in the caller; the
// view ids are inputs here.

export interface ActWindowAction {
  readonly type: 'ir.actions.act_window';
  readonly res_model: string;
  readonly view_mode: string;
  readonly res_id?: number;
  /** Odoo's `views` list: (view id or False, view type). */
  readonly views: readonly (readonly [number | false, string])[];
  readonly name?: string;
  readonly domain?: readonly unknown[];
}

/**
 * `action_view_linked_orders` (myinvois_document_pos.py:72-95): one order
 * opens its form; several open the dedicated list view, ordered as reported
 * on the consolidated invoice (the view itself carries
 * `default_order="sequence_number asc"`), restricted to the linked ids.
 */
export function linkedOrdersAction(input: {
  readonly orderIds: readonly number[];
  readonly listViewId: number;
}): ActWindowAction {
  if (input.orderIds.length === 1) {
    return {
      type: 'ir.actions.act_window',
      res_model: 'pos.order',
      view_mode: 'form',
      res_id: input.orderIds[0],
      views: [[false, 'form']],
    };
  }
  return {
    name: 'Point of Sale Orders',
    type: 'ir.actions.act_window',
    res_model: 'pos.order',
    view_mode: 'list,form',
    views: [
      [input.listViewId, 'list'],
      [false, 'form'],
    ],
    domain: [['id', 'in', [...input.orderIds]]],
  };
}

/**
 * `action_show_myinvois_documents` (myinvois_document_pos.py:97-128): when
 * every document is linked to PoS orders, one document opens the PoS form and
 * several open the PoS list; otherwise Odoo falls back to the base action,
 * represented by null here.
 */
export function posDocumentsAction(input: {
  readonly documentIds: readonly number[];
  /** One flag per document: whether it has at least one PoS order. */
  readonly documentsHavePosOrders: readonly boolean[];
  readonly formViewId: number;
  readonly listViewId: number;
}): ActWindowAction | null {
  if (!input.documentsHavePosOrders.every(Boolean)) {
    return null;
  }
  if (input.documentIds.length === 1) {
    return {
      type: 'ir.actions.act_window',
      res_model: 'myinvois.document',
      view_mode: 'form',
      res_id: input.documentIds[0],
      views: [[input.formViewId, 'form']],
    };
  }
  return {
    name: 'Consolidated Invoices',
    type: 'ir.actions.act_window',
    res_model: 'myinvois.document',
    view_mode: 'list,form',
    views: [
      [input.listViewId, 'list'],
      [input.formViewId, 'form'],
    ],
    domain: [['id', 'in', [...input.documentIds]]],
  };
}
