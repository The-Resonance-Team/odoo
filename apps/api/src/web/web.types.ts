/** The subset of Odoo's session/lang parameters the web client formats dates and numbers with. */
export interface LanguageParameters {
  readonly direction: string;
  readonly date_format: string;
  readonly time_format: string;
  readonly short_time_format: string;
  readonly week_start: number;
  readonly grouping: string;
  readonly decimal_point: string;
  readonly thousands_sep: string;
}

/** GET /web/webclient/translations, in the shape the copied Odoo frontend reads. */
export interface TranslationsPayload {
  readonly hash: string;
  readonly modules: Readonly<Record<string, never>>;
  /** False while the rewrite serves one language: Odoo then skips term merging. */
  readonly multi_lang: boolean;
  readonly lang_parameters: LanguageParameters;
}

/** One entry of the menu dict: root is the pseudo menu, the rest are ir.ui.menu rows. */
export interface MenuEntry {
  readonly id: number | string;
  readonly name: string;
  readonly children: readonly (number | string)[];
  readonly appID: number | null;
  readonly actionID: number | null;
  readonly xmlid: string | null;
}

/** POST /web/webclient/load_menus: a dict keyed by menu id, root included. */
export type MenuTree = Record<string, MenuEntry>;

/**
 * POST /web/action/load: the fields the action service reads, for the action
 * types the rewrite serves (client and window). Optional keys are only set
 * when the database record has them, so the home action keeps its exact shape.
 */
export interface LoadedAction {
  readonly id: number;
  readonly type: string;
  readonly name: string;
  readonly tag?: string;
  readonly target?: string;
  readonly res_model?: string;
  readonly view_mode?: string;
  readonly views?: readonly (readonly (number | false | string)[])[];
  /** URL path of the action, used by the client for URL state. */
  readonly path?: string;
  readonly domain?: unknown;
  readonly context?: unknown;
  readonly limit?: number;
  readonly help?: string;
}

/** One entry of POST /web/action/load_breadcrumbs (action_plugin.js _loadBreadcrumbs). */
export interface BreadcrumbAction {
  /** Action id, xmlid or path; absent for a plain model/record entry. */
  readonly action?: number | string;
  readonly model?: string;
  readonly resId?: number | string;
}

/**
 * One breadcrumb answer: the display name of the action or record, or the
 * error that removes the entry from the breadcrumb (Odoo's two shapes).
 */
export type BreadcrumbResult =
  | { readonly display_name: string | null }
  | { readonly error: string };

/** POST /web/dataset/call_kw: Odoo's model/method envelope. */
export interface CallKwBody {
  readonly model: string;
  readonly method: string;
  readonly args?: readonly unknown[];
  readonly kwargs?: Readonly<Record<string, unknown>>;
}

/** A projected ORM record: field name to the value Odoo would return. */
export type OrmRecord = Record<string, unknown>;
