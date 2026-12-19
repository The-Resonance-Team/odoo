// Port of the pure part of the /board/add_to_dashboard controller.
// Source: odoo-old/addons/board/controllers/main.py:12-44, pinned Odoo 20
// commit 67611077d3ee.
//
// The action lookup, get_view, ir.ui.view.custom create and the boolean reply
// stay with the caller; this module builds the action element and inserts it
// at the top of the first board column.

import { pythonRepr } from './python-repr';
import { findChild, parseXml, serializeXml, type XmlElement } from './xml';

export interface DashboardAction {
  readonly resModel: string;
  /** `views[0][1]` of the referenced action. */
  readonly firstViewType?: string | null;
}

/**
 * The guard of `add_to_dashboard` (main.py:16): the referenced action must be
 * the dashboard form view and an action id must be provided. The `board_view`
 * and `arch` checks that follow are the caller's.
 */
export function canAddActionToDashboard(
  action: DashboardAction | null | undefined,
  actionId: number | false | null | undefined,
): boolean {
  return Boolean(
    action && action.resModel === 'board.board' && action.firstViewType === 'form' && actionId,
  );
}

export interface BoardActionToAdd {
  readonly actionId: number;
  /** The dashboard action title; Odoo defaults it to ''. */
  readonly name?: string;
  readonly viewMode: string;
  readonly context: Readonly<Record<string, unknown>>;
  readonly domain: readonly unknown[];
}

function removeAllowedCompanyIds(
  context: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const { allowed_company_ids: _allowedCompanyIds, ...rest } = context;
  return rest;
}

/**
 * `add_to_dashboard` (main.py:12-44) after the ORM checks: when the arch has
 * a `board/column`, remove `allowed_company_ids` from the context (Odoo pops
 * it from the caller's dict), build the `action` element with Python reprs of
 * the context and domain, insert it at index 0 and return the new arch.
 * Returns null when there is no column to insert into, like Odoo's False.
 */
export function addActionToBoardArch(arch: string, action: BoardActionToAdd): string | null {
  const root = parseXml(arch);
  const board = findChild(root, 'board');
  const column = board ? findChild(board, 'column') : undefined;
  if (!board || !column) {
    return null;
  }
  const actionElement: XmlElement = {
    tag: 'action',
    attributes: {
      name: String(action.actionId),
      string: action.name ?? '',
      view_mode: action.viewMode,
      context: pythonRepr(removeAllowedCompanyIds(action.context)),
      domain: pythonRepr(action.domain),
    },
    children: [],
  };
  const updatedColumn: XmlElement = { ...column, children: [actionElement, ...column.children] };
  const updatedBoard: XmlElement = {
    ...board,
    children: board.children.map((child) => (child === column ? updatedColumn : child)),
  };
  return serializeXml({
    ...root,
    children: root.children.map((child) => (child === board ? updatedBoard : child)),
  });
}
