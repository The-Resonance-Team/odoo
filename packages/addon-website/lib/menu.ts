// `website.menu` pure behavior, ported from Odoo 20
// addons/website/models/website_menu.py.

import { decodeQuery, parseUrl } from './urls';

/**
 * The stored URL of a menu (website_menu.py:73-78): '#' for a mega menu or a
 * menu with children, otherwise the page URL (when a page is linked) or the
 * manual URL, falling back to '#'.
 */
export function computeMenuUrl(input: {
  isMegaMenu: boolean;
  hasChildren: boolean;
  pageUrl: string | null;
  manualUrl: string | null;
}): string {
  if (input.isMegaMenu || input.hasChildren) {
    return '#';
  }
  const url = input.pageUrl !== null ? input.pageUrl : input.manualUrl;
  return url || '#';
}

/**
 * Heuristic URL cleaning (website_menu.py:275-284): mail-like URLs get a
 * mailto: scheme, other scheme-less URLs a leading '/', except the '#top' and
 * '#bottom' anchors. '#' therefore becomes '/#'.
 */
export function cleanMenuUrl(url: string): string {
  if (url && !url.startsWith('/') && url !== '#top' && url !== '#bottom') {
    if (url.includes('@')) {
      if (!url.startsWith('mailto')) {
        return `mailto:${url}`;
      }
    } else if (!url.startsWith('http')) {
      return `/${url}`;
    }
  }
  return url;
}

/**
 * Whether a menu is active for the request URL (website_menu.py:286-341):
 * a leaf menu matches on the unslugged path, then exact page path, query subset
 * and domain; a container menu is active when one child is.
 */
export function isMenuActive(input: {
  menuUrl: string;
  hasChildren: boolean;
  isMegaMenu?: boolean;
  pageId?: number | null;
  requestUrl: string | null;
  childrenActive?: readonly boolean[];
  unslugUrl?: (path: string) => string;
}): boolean {
  if (!input.requestUrl || input.isMegaMenu) {
    return false;
  }
  const request = parseUrl(input.requestUrl);
  if (input.hasChildren) {
    return Boolean(input.childrenActive?.some(Boolean));
  }

  const menu = parseUrl(cleanMenuUrl(input.menuUrl));
  const unslug = input.unslugUrl ?? ((path: string) => path);
  if (unslug(menu.path) !== unslug(request.path)) {
    return false;
  }
  if (input.pageId && menu.path !== request.path) {
    // A page-linked menu is only active on the exact page path.
    return false;
  }
  const requestQuery = new Set(decodeQuery(request.query).map((pair) => JSON.stringify(pair)));
  for (const pair of decodeQuery(menu.query)) {
    if (!requestQuery.has(JSON.stringify(pair))) {
      return false;
    }
  }
  if (menu.netloc && menu.netloc !== request.netloc) {
    return false;
  }
  return true;
}

export interface MenuNode {
  id: number;
  name: string;
  url: string;
  newWindow: boolean;
  isMegaMenu: boolean;
  sequence: number;
  parentId: number | null;
  children: readonly MenuNode[];
}

export interface MenuTreeEntry {
  fields: {
    id: number;
    name: string;
    url: string;
    new_window: boolean;
    is_mega_menu: boolean;
    sequence: number;
    parent_id: number | null;
  };
  children: MenuTreeEntry[];
  is_homepage: boolean;
}

/** Recursive menu tree used by the editor (website_menu.py:343-366 `get_tree`). */
export function buildMenuTree(node: MenuNode, homepageUrl: string | false | null): MenuTreeEntry {
  return {
    fields: {
      id: node.id,
      name: node.name,
      url: node.url,
      new_window: node.newWindow,
      is_mega_menu: node.isMegaMenu,
      sequence: node.sequence,
      parent_id: node.parentId,
    },
    children: node.children.map((child) => buildMenuTree(child, homepageUrl)),
    is_homepage: node.url === (homepageUrl || '/'),
  };
}

const NEGATIVE_OPERATORS = new Set([
  'not any',
  'not any!',
  'not in',
  'not like',
  'not ilike',
  'not =like',
  'not =ilike',
  '!=',
]);

export type MenuUrlSearchDecision =
  | { delegate: true }
  | {
      delegate: false;
      combine: 'or';
      fields: ['page_id.url', 'manual_url'];
      operator: string;
      value: string;
    };

/**
 * The URL search delegation (website_menu.py:134-141): '#' values and negative
 * operators are not searchable, otherwise the URL is searched on the page URL
 * or the manual URL.
 */
export function searchMenuUrl(operator: string, value: string): MenuUrlSearchDecision {
  if (value === '#' || value.includes('#') || NEGATIVE_OPERATORS.has(operator)) {
    return { delegate: true };
  }
  return { delegate: false, combine: 'or', fields: ['page_id.url', 'manual_url'], operator, value };
}

export interface MenuUrlResolution {
  pageId: number | null;
  manualUrl: string;
  /** Set when the menu points at the URL of its linked page: the page URL must be rewritten. */
  rewritePageUrl?: string;
}

/**
 * The decision of the URL inverse (website_menu.py:80-131): anchors stay manual
 * links (prefixed by the referer path for bare anchors), a known page wins, a
 * controller route or an external URL becomes a manual link, and another
 * internal URL is written on the linked page.
 */
export function resolveMenuUrlInput(input: {
  url: string;
  pageId: number | null;
  hasRequest?: boolean;
  refererPath?: string | null;
  findPage: (urls: string[]) => number | null;
  routeExists: (url: string) => boolean;
}): MenuUrlResolution {
  const { url } = input;
  if (!url) {
    return { pageId: null, manualUrl: '' };
  }

  if (url.includes('#')) {
    let manualUrl = url;
    if (
      input.hasRequest &&
      url.startsWith('#') &&
      url.length > 1 &&
      url !== '#top' &&
      url !== '#bottom'
    ) {
      manualUrl = `${input.refererPath ?? ''}${url}`;
    }
    return { pageId: null, manualUrl };
  }

  const page = input.findPage([url, `/${url}`]);
  if (page !== null) {
    return { pageId: page, manualUrl: '' };
  }

  if (input.pageId !== null) {
    if (input.routeExists(url)) {
      return { pageId: null, manualUrl: url };
    }
    if (parseUrl(url).netloc) {
      return { pageId: null, manualUrl: url };
    }
    return { pageId: input.pageId, manualUrl: '', rewritePageUrl: url };
  }

  return { pageId: null, manualUrl: url };
}
