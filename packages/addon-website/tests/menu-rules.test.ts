import { describe, expect, test } from 'bun:test';

import {
  computeMenuDisplayName,
  computeMenuVisible,
  hasMegaMenuBranding,
  isMenuCacheDisabled,
  planMegaMenuWrite,
  validateMenuHierarchy,
} from '../index';

// Odoo 20 sources: addons/website/models/website_menu.py and website.py.

describe('validateMenuHierarchy (website_menu.py:143-171)', () => {
  const valid = {
    parentDepth: 1,
    parentIsMegaMenu: false,
    isMegaMenu: false,
    hasChildren: false,
    childHasChildren: false,
  };

  test('a valid hierarchy has no error', () => {
    expect(validateMenuHierarchy(valid)).toBeNull();
    expect(validateMenuHierarchy({ ...valid, parentDepth: 2 })).toBeNull();
  });

  test('more than two parent levels are rejected', () => {
    expect(validateMenuHierarchy({ ...valid, parentDepth: 3 })).toBe('menu-hierarchy-too-deep');
  });

  test('a mega menu cannot have a parent nor a child', () => {
    expect(validateMenuHierarchy({ ...valid, parentIsMegaMenu: true })).toBe(
      'mega-menu-parent-or-child',
    );
    expect(validateMenuHierarchy({ ...valid, parentDepth: 2, isMegaMenu: true })).toBe(
      'mega-menu-parent-or-child',
    );
    expect(validateMenuHierarchy({ ...valid, isMegaMenu: true, hasChildren: true })).toBe(
      'mega-menu-parent-or-child',
    );
    expect(validateMenuHierarchy({ ...valid, isMegaMenu: true })).toBeNull();
  });

  test('a menu with children cannot be a submenu', () => {
    expect(validateMenuHierarchy({ ...valid, parentDepth: 2, hasChildren: true })).toBe(
      'menu-with-children-as-submenu',
    );
    expect(validateMenuHierarchy({ ...valid, hasChildren: true, childHasChildren: true })).toBe(
      'menu-with-children-as-submenu',
    );
  });
});

describe('mega menu content (website_menu.py:51-60, 173-180)', () => {
  test('branding is forbidden', () => {
    expect(hasMegaMenuBranding('<div data-oe-model="x">')).toBe(true);
    expect(hasMegaMenuBranding('<div>ok</div>')).toBe(false);
    expect(hasMegaMenuBranding(false)).toBe(false);
  });

  test('enabling an empty mega menu renders the default template, disabling clears', () => {
    expect(planMegaMenuWrite(true, false)).toBe('render-default-template');
    expect(planMegaMenuWrite(true, true)).toBe('none');
    expect(planMegaMenuWrite(false, true)).toBe('clear');
  });
});

describe('computeMenuVisible (website_menu.py:256-273)', () => {
  test('internal users see everything', () => {
    expect(
      computeMenuVisible({
        isInternalUser: true,
        page: { isVisible: false, viewVisibility: 'public', viewAllowed: false },
      }),
    ).toBe(true);
  });

  test('a page menu needs a visible page and an allowed or password view', () => {
    expect(
      computeMenuVisible({
        isInternalUser: false,
        page: { isVisible: true, viewVisibility: 'public', viewAllowed: true },
      }),
    ).toBe(true);
    expect(
      computeMenuVisible({
        isInternalUser: false,
        page: { isVisible: false, viewVisibility: 'public', viewAllowed: true },
      }),
    ).toBe(false);
    expect(
      computeMenuVisible({
        isInternalUser: false,
        page: { isVisible: true, viewVisibility: 'public', viewAllowed: false },
      }),
    ).toBe(false);
    expect(
      computeMenuVisible({
        isInternalUser: false,
        page: { isVisible: true, viewVisibility: 'password', viewAllowed: false },
      }),
    ).toBe(true);
  });

  test('a controller page menu needs a published page', () => {
    expect(
      computeMenuVisible({
        isInternalUser: false,
        controllerPage: { isPublished: false, viewVisibility: 'public', viewAllowed: true },
      }),
    ).toBe(false);
    expect(
      computeMenuVisible({
        isInternalUser: false,
        controllerPage: { isPublished: true, viewVisibility: 'public', viewAllowed: true },
      }),
    ).toBe(true);
  });
});

describe('computeMenuDisplayName (website_menu.py:62-71)', () => {
  test('the default name is kept outside multi-website display', () => {
    expect(
      computeMenuDisplayName({
        name: 'Menu',
        websiteName: 'Site',
        displayWebsite: false,
        hasMultiWebsiteGroup: false,
      }),
    ).toBeNull();
  });

  test('the website name is appended in multi-website display', () => {
    expect(
      computeMenuDisplayName({
        name: 'Menu',
        websiteName: 'Site',
        displayWebsite: true,
        hasMultiWebsiteGroup: false,
      }),
    ).toBe('Menu [Site]');
    expect(
      computeMenuDisplayName({
        name: 'Menu',
        websiteName: null,
        displayWebsite: false,
        hasMultiWebsiteGroup: true,
      }),
    ).toBe('Menu');
  });
});

describe('isMenuCacheDisabled (website.py:283-291)', () => {
  test('a record-like URL or a group restriction disables the cache', () => {
    expect(isMenuCacheDisabled([{ url: '/shop', hasGroups: false }])).toBe(false);
    expect(isMenuCacheDisabled([{ url: '/shop/1', hasGroups: false }])).toBe(true);
    expect(isMenuCacheDisabled([{ url: '/shop/product-2/', hasGroups: false }])).toBe(true);
    expect(isMenuCacheDisabled([{ url: '/shop', hasGroups: true }])).toBe(true);
  });
});
