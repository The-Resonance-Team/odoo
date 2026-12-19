// Hierarchy, visibility and display rules of `website.menu`, ported from
// Odoo 20 addons/website/models/website_menu.py and website.py.

export type MenuHierarchyError =
  | 'menu-hierarchy-too-deep'
  | 'mega-menu-parent-or-child'
  | 'menu-with-children-as-submenu';

/**
 * The hierarchy constraints of website_menu.py:143-171: at most two parent
 * levels, a mega menu has no parent nor child, and a menu with children cannot
 * become a submenu.
 */
export function validateMenuHierarchy(input: {
  parentDepth: number;
  parentIsMegaMenu: boolean;
  isMegaMenu: boolean;
  hasChildren: boolean;
  childHasChildren: boolean;
}): MenuHierarchyError | null {
  if (input.parentDepth > 2) {
    return 'menu-hierarchy-too-deep';
  }
  if (
    input.parentIsMegaMenu ||
    (input.isMegaMenu && (input.parentDepth >= 2 || input.hasChildren))
  ) {
    return 'mega-menu-parent-or-child';
  }
  if (input.hasChildren && (input.parentDepth >= 2 || input.childHasChildren)) {
    return 'menu-with-children-as-submenu';
  }
  return null;
}

/** Branding is forbidden in mega menu content (website_menu.py:173-180). */
export function hasMegaMenuBranding(content: string | false | null | undefined): boolean {
  return Boolean(content && content.includes(' data-oe-model='));
}

/**
 * What the is_mega_menu inverse does (website_menu.py:51-60): render the
 * default template when enabling an empty mega menu, clear both fields when
 * disabling it, nothing otherwise.
 */
export function planMegaMenuWrite(
  isMegaMenu: boolean,
  hasContent: boolean,
): 'render-default-template' | 'clear' | 'none' {
  if (isMegaMenu) {
    return hasContent ? 'none' : 'render-default-template';
  }
  return 'clear';
}

export interface MenuVisibilityInput {
  isInternalUser: boolean;
  page?: { isVisible: boolean; viewVisibility: string; viewAllowed: boolean };
  controllerPage?: { isPublished: boolean; viewVisibility: string; viewAllowed: boolean };
}

/**
 * Menu visibility for non-internal users (website_menu.py:256-273): a page
 * menu is hidden when the page is not visible, or when its view is neither
 * password-protected nor allowed.
 */
export function computeMenuVisible(input: MenuVisibilityInput): boolean {
  let visible = true;
  if (input.page && !input.isInternalUser) {
    const page = input.page;
    if (!page.isVisible || (page.viewVisibility !== 'password' && !page.viewAllowed)) {
      visible = false;
    }
  }
  if (input.controllerPage && !input.isInternalUser) {
    const page = input.controllerPage;
    if (!page.isPublished || (page.viewVisibility !== 'password' && !page.viewAllowed)) {
      visible = false;
    }
  }
  return visible;
}

/**
 * Whether the menu cache must be disabled (website.py:283-291
 * `is_menu_cache_disabled`): a menu URL that looks like a record id or a menu
 * restricted to groups.
 */
export function isMenuCacheDisabled(
  menus: ReadonlyArray<{ url: string; hasGroups: boolean }>,
): boolean {
  return menus.some((menu) => /[/](([^/=?&]+-)?[0-9]+)([/]|$)/.test(menu.url) || menu.hasGroups);
}

/**
 * Menu display name (website_menu.py:62-71): the website name is appended only
 * in multi-website mode. Null means the default name.
 */
export function computeMenuDisplayName(input: {
  name: string;
  websiteName: string | null;
  displayWebsite: boolean;
  hasMultiWebsiteGroup: boolean;
}): string | null {
  if (!input.displayWebsite && !input.hasMultiWebsiteGroup) {
    return null;
  }
  let name = input.name || '';
  if (input.websiteName) {
    name += ` [${input.websiteName}]`;
  }
  return name;
}
