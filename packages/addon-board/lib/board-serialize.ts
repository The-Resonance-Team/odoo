// Port of the board arch serialization.
// Sources: odoo-old/addons/board/static/src/board_controller.js:121-133
// (saveBoard) and the `board.arch` template in board_controller.xml:70-86,
// pinned Odoo 20 commit 67611077d3ee.

import type { BoardAction, BoardArch } from './board-arch';
import { serializeXml, type XmlElement } from './xml';

function boardActionElement(action: BoardAction): XmlElement {
  const attributes: Record<string, string> = { name: String(action.actionId) };
  if (action.title !== null) {
    attributes.string = action.title;
  }
  if (action.viewMode !== null) {
    attributes.view_mode = action.viewMode;
  }
  if (action.context !== null) {
    attributes.context = action.context;
  }
  if (action.domainString !== undefined) {
    attributes.domain = action.domainString;
  }
  attributes.fold = action.isFolded ? '1' : '0';
  return { tag: 'action', attributes, children: [] };
}

/**
 * The arch saved by `saveBoard` (board_controller.js:121-133): the
 * `board.arch` template rendered from the board state, with the layout on the
 * board element. Attributes the template leaves null are omitted.
 */
export function serializeBoardArch(board: BoardArch): string {
  const formAttributes: Record<string, string> = {};
  if (board.title !== null) {
    formAttributes.string = board.title;
  }
  const boardAttributes: Record<string, string> = {};
  if (board.layout !== null) {
    boardAttributes.style = board.layout;
  }
  return serializeXml({
    tag: 'form',
    attributes: formAttributes,
    children: [
      {
        tag: 'board',
        attributes: boardAttributes,
        children: board.columns.map((column) => ({
          tag: 'column',
          attributes: {},
          children: column.actions.map(boardActionElement),
        })),
      },
    ],
  });
}
