// Theme and view-selection decisions of the Odoo 20 `website` addon
// (addons/website/models/ir_ui_view.py, theme_models.py, website.py).

import type { DomainLeaf } from './domain';

/**
 * Template lookup domain (ir_ui_view.py:394-406 `_get_template_domain`): keep
 * only generic views and the current website's specific ones.
 */
export function getTemplateDomain(
  baseDomain: readonly DomainLeaf[],
  websiteId: number | false,
): DomainLeaf[] {
  return [...baseDomain, ['website_id', 'in', [false, websiteId]]];
}

/** Template ordering (ir_ui_view.py:432-435): website-specific views first. */
export function getTemplateOrder(baseOrder: string): string {
  return `website_id asc, ${baseOrder}`;
}

export interface VisibilityDecision {
  allowed: boolean;
  error?: 'forbidden' | 'password-required';
  unlockView?: boolean;
}

/**
 * Access decision of a website view (ir_ui_view.py:435-480 `_handle_visibility`):
 * public views are open to all; otherwise designers bypass the check, a
 * connected view forbids public users, a password view unlocks with the right
 * password, and any other visibility relies on record access.
 */
export function handleVisibility(input: {
  visibility: string;
  hasDesignerGroup: boolean;
  isPublicUser: boolean;
  viewId: number;
  unlockedViewIds: readonly number[];
  passwordProvided: string | null | undefined;
  visibilityPassword: string | null | undefined;
  verifyPassword: (password: string, hashed: string) => boolean;
  hasViewAccess: boolean;
}): VisibilityDecision {
  if (input.visibility === 'public' || input.hasDesignerGroup) {
    return { allowed: true };
  }

  let error: VisibilityDecision['error'];
  if (input.visibility === 'connected' && input.isPublicUser) {
    error = 'forbidden';
  } else if (
    input.visibility === 'password' &&
    (input.isPublicUser || !input.unlockedViewIds.includes(input.viewId))
  ) {
    if (
      input.passwordProvided &&
      input.visibilityPassword &&
      input.verifyPassword(input.passwordProvided, input.visibilityPassword)
    ) {
      return { allowed: true, unlockView: true };
    }
    error = 'password-required';
  }

  if (input.visibility !== 'password' && input.visibility !== 'connected' && !input.hasViewAccess) {
    error = 'forbidden';
  }

  return error ? { allowed: false, error } : { allowed: true };
}

/** Default language code of a website context, false without a website (ir_ui_view.py:488-494). */
export function getDefaultLangCode(input: {
  websiteId: number | false | null;
  websiteDefaultLangCode: string;
}): string | false {
  return input.websiteId ? input.websiteDefaultLangCode : false;
}

/**
 * Whether a view active flag must be written (theme_models.py:349-368
 * `_toggle_view`): theme views are always toggled, while a non-theme view
 * already in the requested state and without a website-specific copy is left
 * untouched.
 */
export function toggleViewDecision(input: {
  isThemeView: boolean;
  hasSpecificView: boolean;
  active: boolean;
  requestedActive: boolean;
}): boolean {
  if (input.isThemeView) {
    return true;
  }
  return !(!input.hasSpecificView && input.requestedActive === input.active);
}

/** Whether an asset active flag must be written (theme_models.py:332-347 `_toggle_asset`). */
export function toggleAssetDecision(input: {
  hasThemeAsset: boolean;
  hasSpecificAsset: boolean;
  active: boolean;
  requestedActive: boolean;
}): boolean {
  if (input.hasThemeAsset) {
    return true;
  }
  return !(!input.hasSpecificAsset && input.requestedActive === input.active);
}

/**
 * The views disabled before enabling one (theme_models.py:370-393 `enable_view`):
 * the other header, footer or header-width templates are exclusive.
 */
export function enableViewTargets(input: {
  xmlId: string;
  headerTemplates: readonly string[];
  footerTemplates: readonly string[];
  headerWidthTemplates: readonly string[];
}): { templatesToDisable: string[]; enable: string } {
  let templatesToDisable: string[] = [];
  if (input.headerTemplates.includes(input.xmlId)) {
    templatesToDisable = [...input.headerTemplates];
  } else if (input.footerTemplates.includes(input.xmlId)) {
    templatesToDisable = [...input.footerTemplates];
  } else if (input.headerWidthTemplates.includes(input.xmlId)) {
    templatesToDisable = [...input.headerWidthTemplates];
  }
  return { templatesToDisable, enable: input.xmlId };
}

/**
 * The homepage page targeted by a page option (theme_models.py:395-411
 * `set_page_option`), or null when there is no matching homepage.
 */
export function setPageOptionTarget(input: {
  websiteId: number;
  homepageUrl: string | false | null | undefined;
  pages: ReadonlyArray<{ id: number; websiteId: number | null; url: string }>;
}): number | null {
  const homepageUrl = input.homepageUrl || '/';
  const page = input.pages.find(
    (candidate) => candidate.websiteId === input.websiteId && candidate.url === homepageUrl,
  );
  return page ? page.id : null;
}

/**
 * A configurator feature targets exactly one of a module or a page view
 * (website_configurator_feature.py:27-31 `_check_module_xor_page_view`).
 */
export function validateFeatureSelection(input: {
  moduleId: number | false | null;
  pageViewId: number | false | null;
}): 'module-or-page-view' | null {
  return Boolean(input.moduleId) === Boolean(input.pageViewId) ? 'module-or-page-view' : null;
}
