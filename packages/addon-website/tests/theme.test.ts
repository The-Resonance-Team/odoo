import { describe, expect, test } from 'bun:test';

import {
  enableViewTargets,
  getDefaultLangCode,
  getTemplateDomain,
  getTemplateOrder,
  handleVisibility,
  setPageOptionTarget,
  toggleAssetDecision,
  toggleViewDecision,
  validateFeatureSelection,
} from '../index';

// Odoo 20 sources: addons/website/models/ir_ui_view.py, theme_models.py,
// website.py and website_configurator_feature.py.

describe('template lookup (ir_ui_view.py:394-435)', () => {
  test('the website filter keeps generic views and the current website ones', () => {
    expect(getTemplateDomain([['active', '=', true]], 3)).toEqual([
      ['active', '=', true],
      ['website_id', 'in', [false, 3]],
    ]);
    expect(getTemplateDomain([], false)).toEqual([['website_id', 'in', [false, false]]]);
  });

  test('website-specific templates are ordered first', () => {
    expect(getTemplateOrder('priority desc, id')).toBe('website_id asc, priority desc, id');
  });
});

describe('handleVisibility (ir_ui_view.py:435-480)', () => {
  const base = {
    visibility: 'public',
    hasDesignerGroup: false,
    isPublicUser: false,
    viewId: 1,
    unlockedViewIds: [],
    passwordProvided: null,
    visibilityPassword: null,
    verifyPassword: () => false,
    hasViewAccess: true,
  };

  test('public views are open, designers bypass every check', () => {
    expect(handleVisibility(base)).toEqual({ allowed: true });
    expect(
      handleVisibility({ ...base, visibility: 'restricted_group', hasDesignerGroup: true }),
    ).toEqual({
      allowed: true,
    });
  });

  test('a connected view forbids public users only', () => {
    expect(handleVisibility({ ...base, visibility: 'connected', isPublicUser: true })).toEqual({
      allowed: false,
      error: 'forbidden',
    });
    expect(handleVisibility({ ...base, visibility: 'connected', isPublicUser: false })).toEqual({
      allowed: true,
    });
  });

  test('a password view unlocks with the right password', () => {
    expect(
      handleVisibility({
        ...base,
        visibility: 'password',
        passwordProvided: 'secret',
        visibilityPassword: 'hashed',
        verifyPassword: (password, hashed) => password === 'secret' && hashed === 'hashed',
      }),
    ).toEqual({ allowed: true, unlockView: true });
    expect(
      handleVisibility({
        ...base,
        visibility: 'password',
        passwordProvided: 'wrong',
        visibilityPassword: 'hashed',
        verifyPassword: () => false,
      }),
    ).toEqual({ allowed: false, error: 'password-required' });
  });

  test('an already unlocked password view is open to logged users', () => {
    expect(
      handleVisibility({
        ...base,
        visibility: 'password',
        unlockedViewIds: [1],
        isPublicUser: false,
      }),
    ).toEqual({ allowed: true });
  });

  test('other visibilities rely on record access', () => {
    expect(
      handleVisibility({ ...base, visibility: 'restricted_group', hasViewAccess: true }),
    ).toEqual({
      allowed: true,
    });
    expect(
      handleVisibility({ ...base, visibility: 'restricted_group', hasViewAccess: false }),
    ).toEqual({
      allowed: false,
      error: 'forbidden',
    });
  });
});

describe('getDefaultLangCode (ir_ui_view.py:488-494)', () => {
  test('the website default language, false without a website', () => {
    expect(getDefaultLangCode({ websiteId: 1, websiteDefaultLangCode: 'fr_FR' })).toBe('fr_FR');
    expect(getDefaultLangCode({ websiteId: false, websiteDefaultLangCode: 'fr_FR' })).toBe(false);
  });
});

describe('toggleViewDecision (theme_models.py:349-368)', () => {
  test('theme views are always toggled', () => {
    expect(
      toggleViewDecision({
        isThemeView: true,
        hasSpecificView: false,
        active: true,
        requestedActive: true,
      }),
    ).toBe(true);
  });

  test('an unchanged non-theme view without specific copy is left alone', () => {
    expect(
      toggleViewDecision({
        isThemeView: false,
        hasSpecificView: false,
        active: true,
        requestedActive: true,
      }),
    ).toBe(false);
    expect(
      toggleViewDecision({
        isThemeView: false,
        hasSpecificView: false,
        active: true,
        requestedActive: false,
      }),
    ).toBe(true);
    expect(
      toggleViewDecision({
        isThemeView: false,
        hasSpecificView: true,
        active: true,
        requestedActive: true,
      }),
    ).toBe(true);
  });
});

describe('toggleAssetDecision (theme_models.py:332-347)', () => {
  test('a theme asset is always toggled, others only when needed', () => {
    expect(
      toggleAssetDecision({
        hasThemeAsset: true,
        hasSpecificAsset: false,
        active: true,
        requestedActive: true,
      }),
    ).toBe(true);
    expect(
      toggleAssetDecision({
        hasThemeAsset: false,
        hasSpecificAsset: false,
        active: true,
        requestedActive: true,
      }),
    ).toBe(false);
    expect(
      toggleAssetDecision({
        hasThemeAsset: false,
        hasSpecificAsset: false,
        active: true,
        requestedActive: false,
      }),
    ).toBe(true);
    expect(
      toggleAssetDecision({
        hasThemeAsset: false,
        hasSpecificAsset: true,
        active: true,
        requestedActive: true,
      }),
    ).toBe(true);
  });
});

describe('enableViewTargets (theme_models.py:370-393)', () => {
  const templates = {
    headerTemplates: ['header-a', 'header-b'],
    footerTemplates: ['footer-a'],
    headerWidthTemplates: ['width-a'],
  };

  test('header templates are exclusive', () => {
    expect(enableViewTargets({ xmlId: 'header-b', ...templates })).toEqual({
      templatesToDisable: ['header-a', 'header-b'],
      enable: 'header-b',
    });
  });

  test('footer and header width templates are exclusive too', () => {
    expect(enableViewTargets({ xmlId: 'footer-a', ...templates }).templatesToDisable).toEqual([
      'footer-a',
    ]);
    expect(enableViewTargets({ xmlId: 'width-a', ...templates }).templatesToDisable).toEqual([
      'width-a',
    ]);
  });

  test('an unrelated view disables nothing', () => {
    expect(enableViewTargets({ xmlId: 'other', ...templates })).toEqual({
      templatesToDisable: [],
      enable: 'other',
    });
  });
});

describe('setPageOptionTarget (theme_models.py:395-411)', () => {
  const pages = [
    { id: 1, websiteId: 1, url: '/' },
    { id: 2, websiteId: 1, url: '/shop' },
    { id: 3, websiteId: 2, url: '/shop' },
  ];

  test('the homepage page of the website is targeted', () => {
    expect(setPageOptionTarget({ websiteId: 1, homepageUrl: '/shop', pages })).toBe(2);
    expect(setPageOptionTarget({ websiteId: 2, homepageUrl: '/shop', pages })).toBe(3);
  });

  test('/ is the homepage fallback and no match is null', () => {
    expect(setPageOptionTarget({ websiteId: 1, homepageUrl: '', pages })).toBe(1);
    expect(setPageOptionTarget({ websiteId: 3, homepageUrl: '', pages })).toBeNull();
  });
});

describe('validateFeatureSelection (website_configurator_feature.py:27-31)', () => {
  test('exactly one of module and page view is required', () => {
    expect(validateFeatureSelection({ moduleId: 1, pageViewId: false })).toBeNull();
    expect(validateFeatureSelection({ moduleId: false, pageViewId: 2 })).toBeNull();
    expect(validateFeatureSelection({ moduleId: 1, pageViewId: 2 })).toBe('module-or-page-view');
    expect(validateFeatureSelection({ moduleId: false, pageViewId: false })).toBe(
      'module-or-page-view',
    );
  });
});
