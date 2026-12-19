// Port of the board arch parser.
// Source: odoo-old/addons/board/static/src/board_view.js:6-55
// (BoardArchParser.parse), pinned Odoo 20 commit 67611077d3ee.
//
// The parser walks the form view arch and groups `action` nodes by the
// `column` they appear under. Odoo always seeds three columns, whatever the
// layout; the layout only controls how many are rendered.

import { BoardError } from './errors';
import { parseBoardDomain, type BoardDomain } from './board-domain';
import { parseXml, visitElements } from './xml';

/** Layouts offered by the dashboard header (board_controller.xml:23). */
export const BOARD_LAYOUTS = ['1', '1-1', '1-1-1', '1-2', '2-1'] as const;

/** Fallback layout of a `<board>` without a style attribute (board_view.js:24). */
export const DEFAULT_BOARD_LAYOUT = '2-1';

/** Odoo seeds exactly three columns (board_view.js:13). */
export const BOARD_COLUMN_COUNT = 3;

export interface BoardAction {
  /** Runtime key, assigned in document order from 1 (board_view.js:7,36). */
  readonly id: number;
  /** The `string` attribute, or null when absent. */
  readonly title: string | null;
  /** `parseInt(name, 10)`; NaN when the name is absent or not numeric. */
  readonly actionId: number;
  readonly viewMode: string | null;
  /** The raw `context` attribute; the web client evaluates it. */
  readonly context: string | null;
  /** `Boolean(parseInt(fold, 10))`; false when fold is absent. */
  readonly isFolded: boolean;
  /** `new Domain(domain).toList()` when the domain attribute exists. */
  readonly domain?: BoardDomain;
  /** The original domain attribute, which Odoo re-serializes verbatim. */
  readonly domainString?: string;
}

export interface BoardColumn {
  readonly actions: readonly BoardAction[];
}

export interface BoardArch {
  readonly title: string | null;
  readonly layout: string | null;
  readonly colNumber: number;
  readonly isEmpty: boolean;
  readonly columns: readonly BoardColumn[];
  readonly customViewId: number | false;
}

interface MutableBoardArch {
  title: string | null;
  layout: string | null;
  colNumber: number;
  isEmpty: boolean;
  columns: { actions: BoardAction[] }[];
  customViewId: number | false;
}

interface MutableBoardAction {
  id: number;
  title: string | null;
  actionId: number;
  viewMode: string | null;
  context: string | null;
  isFolded: boolean;
  domain?: BoardDomain;
  domainString?: string;
}

/**
 * `BoardArchParser.parse` (board_view.js:6-55): collect the form title, the
 * board layout and one action list per column. Action ids are sequential in
 * document order; a domain attribute is parsed once and kept alongside its
 * original text.
 */
export function parseBoardArch(arch: string, customViewId: number | false = false): BoardArch {
  const root = parseXml(arch);
  let nextId = 1;
  let currentIndex = -1;
  const board: MutableBoardArch = {
    title: null,
    layout: null,
    colNumber: 0,
    isEmpty: true,
    columns: Array.from({ length: BOARD_COLUMN_COUNT }, () => ({ actions: [] })),
    customViewId,
  };

  visitElements(root, (node) => {
    switch (node.tag) {
      case 'form':
        board.title = node.attributes.string ?? null;
        break;
      case 'board': {
        const layout = node.attributes.style || DEFAULT_BOARD_LAYOUT;
        board.layout = layout;
        board.colNumber = layout.split('-').length;
        break;
      }
      case 'column':
        currentIndex += 1;
        break;
      case 'action': {
        board.isEmpty = false;
        const fold = node.attributes.fold;
        const action: MutableBoardAction = {
          id: nextId,
          title: node.attributes.string ?? null,
          actionId: Number.parseInt(node.attributes.name ?? '', 10),
          viewMode: node.attributes.view_mode ?? null,
          context: node.attributes.context ?? null,
          isFolded: Boolean(fold !== undefined ? Number.parseInt(fold, 10) : 0),
        };
        nextId += 1;
        const domain = node.attributes.domain;
        if (domain !== undefined) {
          action.domain = parseBoardDomain(domain);
          action.domainString = domain;
        }
        const column = board.columns[currentIndex];
        if (!column) {
          throw new BoardError(
            'invalid-arch',
            `action outside the ${BOARD_COLUMN_COUNT} seeded board columns`,
          );
        }
        column.actions.push(action);
        break;
      }
      default:
        break;
    }
  });

  return board;
}
