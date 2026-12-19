// Port of the sub-view setup of a dashboard action.
// Source: odoo-old/addons/board/static/src/board_action.js:18-81
// (BoardAction.setup and selectRecord), pinned Odoo 20 commit 67611077d3ee.
//
// The action result comes from `/web/action/load` in Odoo. The `context`
// attribute of the dashboard action is a Python expression string evaluated by
// the web client's py_js; here it is expected already evaluated (see
// docs/diff/board.md).

export interface BoardActionViewDescriptor {
  readonly actionId: number;
  readonly viewMode?: string | null;
  /** The evaluated `context` attribute of the dashboard action. */
  readonly context?: Readonly<Record<string, unknown>> | null;
  readonly domain?: readonly unknown[] | null;
}

export interface LoadedBoardAction {
  readonly res_model: string;
  readonly views: readonly (readonly [number | false, string])[];
}

export interface BoardActionViewProps {
  resModel: string;
  type: string;
  display: { controlPanel: false };
  viewId?: number | false;
  views: (readonly [number | false, string])[];
  context?: Record<string, unknown>;
  groupBy?: string | readonly string[] | undefined;
  domain?: readonly unknown[];
  allowSelectors?: false;
}

export interface BoardActionView {
  /** The form view of the loaded action, false when it has none. */
  readonly formViewId: number | false;
  readonly props: BoardActionViewProps;
}

/**
 * `BoardAction.setup` (board_action.js:18-70): derive the View props from the
 * dashboard action and the loaded action. Returns null when the action does
 * not exist anymore, which Odoo renders as "Invalid action".
 *
 * The view mode defaults to the first view of the action, the search view is
 * paired with it, the action context is merged with the user's language
 * (which wins), a string `group_by` is wrapped in a list, and a list view
 * loses its selectors.
 */
export function buildBoardActionView(
  action: BoardActionViewDescriptor,
  loadedAction: LoadedBoardAction | null | undefined,
  userLang: string,
): BoardActionView | null {
  if (!loadedAction) {
    return null;
  }
  const firstView = loadedAction.views[0];
  const viewMode = action.viewMode || firstView?.[1];
  if (!viewMode) {
    throw new Error('the loaded board action has no view');
  }
  const formView = loadedAction.views.find((view) => view[1] === 'form');
  const formViewId = formView ? formView[0] : false;
  const view = loadedAction.views.find((candidate) => candidate[1] === viewMode);
  const searchView = loadedAction.views.find((candidate) => candidate[1] === 'search');
  const props: BoardActionViewProps = {
    resModel: loadedAction.res_model,
    type: viewMode,
    display: { controlPanel: false },
    views: [
      [view ? view[0] || false : false, viewMode],
      [searchView ? searchView[0] : false, 'search'],
    ],
  };
  if (view) {
    props.viewId = view[0];
  }
  if (action.context) {
    const context: Record<string, unknown> = { ...action.context, lang: userLang };
    props.context = context;
    if ('group_by' in context) {
      const groupBy = context.group_by;
      props.groupBy = typeof groupBy === 'string' ? [groupBy] : (groupBy as string[] | undefined);
    }
  }
  if (action.domain) {
    props.domain = action.domain;
  }
  if (viewMode === 'list') {
    props.allowSelectors = false;
  }
  return { formViewId, props };
}

export interface BoardRecordAction {
  readonly type: 'ir.actions.act_window';
  readonly res_model: string;
  readonly views: (readonly [number | false, 'form'])[];
  readonly res_id: number;
}

/** `selectRecord` (board_action.js:71-81): open one record in its form view. */
export function buildBoardRecordAction(
  resModel: string,
  resId: number,
  formViewId: number | false,
): BoardRecordAction {
  return {
    type: 'ir.actions.act_window',
    res_model: resModel,
    views: [[formViewId, 'form']],
    res_id: resId,
  };
}
