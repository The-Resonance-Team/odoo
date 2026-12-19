// Port of the "Add to dashboard" menu decisions.
// Source: odoo-old/addons/board/static/src/add_to_board/add_to_board.js:40-100
// (addToBoard and addToBoardItem), pinned Odoo 20 commit 67611077d3ee.

export interface BoardContextSources {
  /** `this.env.searchModel.globalContext`, already evaluated. */
  readonly globalContext: Readonly<Record<string, unknown>>;
  /** `getPreFavoriteValues().context`, already evaluated. */
  readonly context: Readonly<Record<string, unknown>>;
  /** `getPreFavoriteValues().groupBys`. */
  readonly groupBys: readonly string[];
  /** `getPreFavoriteValues().orderBy`. */
  readonly orderBy: readonly unknown[];
}

/**
 * The `context_to_save` sent with the action (add_to_board.js:43-53): the
 * global context without its `search_default_` entries, then the current
 * search context, the order and group selections, and the flag that keeps
 * dashboard domains and contexts separate. Later spreads win, as in Odoo.
 */
export function buildBoardContextToSave(sources: BoardContextSources): Record<string, unknown> {
  const globalContext: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(sources.globalContext)) {
    if (!key.startsWith('search_default_')) {
      globalContext[key] = value;
    }
  }
  return {
    ...globalContext,
    ...sources.context,
    orderedBy: sources.orderBy,
    group_by: sources.groupBys,
    dashboard_merge_domains_contexts: false,
  };
}

/** `groupNumber` and `sequence` of the cog-menu item (add_to_board.js:91-100). */
export const ADD_TO_BOARD_MENU = { groupNumber: 10, sequence: 10 } as const;

export interface AddToBoardConfig {
  readonly actionType?: string | null;
  readonly actionId?: number | false | null;
  readonly viewType?: string | null;
}

/**
 * `addToBoardItem.isDisplayed` (add_to_board.js:94-97): only window actions
 * with an id, and never in a form view.
 */
export function isAddToBoardDisplayed(config: AddToBoardConfig): boolean {
  return (
    config.actionType === 'ir.actions.act_window' &&
    Boolean(config.actionId) &&
    config.viewType !== 'form'
  );
}
