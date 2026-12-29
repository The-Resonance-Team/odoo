// Pure web-layer decisions: webmanifest scoped app name/icons, /pos-self entry access,
// ir.http language matching and the extra ir.ui.view xmlid.
// Sources: odoo-old/addons/pos_self_order/controllers/webmanifest.py, self_entry.py;
// models/ir_http.py; models/ir_ui_view.py.

import { SELF_ORDER_XML_IDS } from './fields';

export function unquotePath(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** `WebManifest._get_scoped_app_name` (webmanifest.py:13-18); null means use super. */
export function getScopedAppName(input: {
  readonly appId: string;
  readonly path: string;
  readonly findConfigNameById: (id: number) => string | undefined | null;
}): string | null {
  if (input.appId !== 'pos_self_order') return null;
  const match = unquotePath(input.path).match(/pos-self\/(\d+)/);
  if (!match) return null;
  return input.findConfigNameById(Number(match[1])) ?? null;
}

export interface ScopedAppIcon {
  readonly src: string;
  readonly sizes: 'any';
  readonly type: 'image/svg+xml' | 'image/png';
}

/** `WebManifest._get_scoped_app_icons` (webmanifest.py:20-32); null means use super. */
export function getScopedAppIcons(input: {
  readonly appId: string;
  readonly usesDefaultLogo: boolean;
  readonly companyId: number;
}): readonly ScopedAppIcon[] | null {
  if (input.appId !== 'pos_self_order') return null;
  if (input.usesDefaultLogo) {
    return [
      {
        src: '/point_of_sale/static/description/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ];
  }
  return [
    {
      src: `/web/image?model=res.company&id=${input.companyId}&field=logo&height=192&width=192`,
      sizes: 'any',
      type: 'image/png',
    },
  ];
}

/** `scoped_app_icon_png` (webmanifest.py:34-38). */
export function scopedAppIconPngTarget(appId: string, usesDefaultLogo: boolean): string {
  return appId === 'pos_self_order' && usesDefaultLogo ? 'point_of_sale' : appId;
}

/** `_verify_entry_access` numeric config id guard (self_entry.py:46-47). */
export function parseEntryConfigId(configId: string | null | undefined): number | null {
  if (!configId || !/^\d+$/.test(configId)) return null;
  return Number(configId);
}

/** `_verify_entry_access` config lookup and nothing-mode guard (self_entry.py:49-59). */
export function isEntryConfigAccessible(input: {
  readonly configId: string | number | null | undefined;
  readonly accessToken?: string | null;
  readonly config: {
    readonly id: number;
    readonly mode: string;
    readonly accessToken: string;
  } | null;
}): boolean {
  const parsedId = parseEntryConfigId(String(input.configId ?? ''));
  if (parsedId === null || !input.config) return false;
  if (input.config.id !== parsedId) return false;
  if (input.accessToken && input.config.accessToken !== input.accessToken) return false;
  return input.config.mode !== 'nothing';
}

/** `_verify_entry_access` returned config access token (self_entry.py:49-80). */
export function resolveEntryConfigAccessToken(input: {
  readonly providedAccessToken: string | null | undefined;
  readonly mode: string;
  readonly configAccessToken: string;
}): string {
  if (input.providedAccessToken && ['kiosk', 'mobile'].includes(input.mode)) {
    return input.configAccessToken;
  }
  return '';
}

export interface EntryTable {
  readonly id: number;
  readonly identifier: string;
  readonly active?: boolean;
  readonly parentId?: number | null;
}

/** `_verify_entry_access` table selection and parent collapse (self_entry.py:68-75). */
export function selectEntryTable(
  tables: readonly EntryTable[],
  mode: string,
  tableIdentifier: string | null | undefined,
): EntryTable | null {
  if (mode !== 'mobile' || !tableIdentifier) return null;
  const table = tables.find(
    (candidate) => candidate.identifier === tableIdentifier && candidate.active !== false,
  );
  if (!table) return null;
  if (table.parentId) return tables.find((candidate) => candidate.id === table.parentId) ?? null;
  return table;
}

/** `IrHttp.get_nearest_lang` (ir_http.py:20-48). */
export function getNearestLang(input: {
  readonly langCode: string | null | undefined;
  readonly path: string;
  readonly referer?: string | null;
  readonly availableCodes: readonly string[];
  readonly baseResult: string;
}): string {
  if (!input.langCode) return input.baseResult;
  let pathWithConfig: string | null = null;
  if (input.path.includes('/pos-self/')) pathWithConfig = input.path;
  else if (
    input.path.includes('/website/translations') &&
    (input.referer || '').includes('/pos-self/')
  ) {
    pathWithConfig = input.referer || null;
  }
  if (!pathWithConfig) return input.baseResult;
  const match = pathWithConfig.match(/\/pos-self(?:\/data)?\/(\d+)/);
  if (!match || input.availableCodes.length === 0) return input.baseResult;
  if (input.availableCodes.includes(input.langCode)) return input.langCode;
  const shortCode = input.langCode.split('_')[0] || '';
  const matched = input.availableCodes.find((code) => code.startsWith(shortCode));
  return matched ?? input.baseResult;
}

/** `IrUiView._get_xml_ids_to_load` (ir_ui_view.py:21-23). */
export function getViewXmlIdsToLoad(baseXmlIds: readonly string[]): string[] {
  return [...baseXmlIds, ...SELF_ORDER_XML_IDS];
}
