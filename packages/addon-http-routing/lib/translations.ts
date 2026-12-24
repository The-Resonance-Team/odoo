/** Frontend translation module lists from http_routing's ir.http. */

/** `_get_translation_frontend_modules_name`: the base frontend modules. */
export const TRANSLATION_FRONTEND_MODULES: readonly string[] = ['web'];

/** `_get_translation_frontend_modules_domain`: no extra modules. */
export const TRANSLATION_FRONTEND_MODULES_DOMAIN: readonly unknown[] = [];

/** Session info translation endpoint (also the controller route). */
export const TRANSLATION_URL = '/website/translations';

/**
 * `get_translation_frontend_modules` after the ORM search: when the extra
 * domain is not always true, the installed modules found for it are appended
 * to the base names. The caller evaluates the domain and runs the search.
 */
export function translationFrontendModules(
  extraNames: readonly string[],
  domainIsAlwaysTrue: boolean,
  searchedInstalledNames: readonly string[] = [],
): string[] {
  return domainIsAlwaysTrue ? [...extraNames] : [...extraNames, ...searchedInstalledNames];
}

/**
 * The controller's `modules += mods.split(',')` when a `mods` parameter is
 * given; duplicates are kept, as in Odoo.
 */
export function appendTranslationModules(
  modules: readonly string[],
  mods: string | null | undefined,
): string[] {
  return mods ? [...modules, ...mods.split(',')] : [...modules];
}
