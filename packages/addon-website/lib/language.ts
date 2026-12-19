// Language decisions of the Odoo 20 `website` addon (addons/website/models/res_lang.py,
// website.py and res_config_settings.py).

export interface FrontendLang {
  code: string;
  hreflang?: string;
}

/**
 * hreflang of the frontend languages (res_lang.py:18-54 `_get_frontend`):
 * the first language of each language group is shortened to its ISO 639 code,
 * the others keep the full locale with '-' instead of '_'. Spanish is special:
 * when es_419 is available it is the one shortened, as es_419 is not a valid
 * hreflang. Odoo sorts the languages by name before this step.
 */
export function assignHreflangs(languages: readonly FrontendLang[]): FrontendLang[] {
  const es419Exists = languages.some((lang) => lang.code === 'es_419');
  const alreadyShortened = new Set<string>();
  return languages.map((lang) => {
    const shortCode = lang.code.split('_')[0];
    const shorten =
      !alreadyShortened.has(shortCode) &&
      !(shortCode === 'es' && lang.code !== 'es_419' && es419Exists);
    if (shorten) {
      alreadyShortened.add(shortCode);
      return { ...lang, hreflang: shortCode };
    }
    return { ...lang, hreflang: lang.code.toLowerCase().replace(/_/g, '-') };
  });
}

/**
 * The website form onchange (website.py:215-219 `_onchange_language_ids`): when
 * the default language is removed from the selected languages, the first one
 * becomes the default.
 */
export function onchangeLanguageIds(input: {
  languageIds: readonly number[];
  defaultLangId: number | null;
}): number | null {
  if (input.languageIds.length && !input.languageIds.includes(input.defaultLangId ?? -1)) {
    return input.languageIds[0];
  }
  return input.defaultLangId;
}

/**
 * The settings onchange (res_config_settings.py:187-196
 * `_onchange_language_ids`): no language falls back to the default language,
 * a removed default becomes the first language, and the count is updated.
 */
export function resConfigOnchangeLanguageIds(input: {
  languageIds: readonly number[];
  websiteDefaultLangId: number | null;
  fallbackDefaultLangId: number;
}): { websiteDefaultLangId: number; websiteLanguageCount: number } {
  let defaultLangId = input.websiteDefaultLangId;
  if (!input.languageIds.length) {
    defaultLangId = input.fallbackDefaultLangId;
  } else if (!input.languageIds.includes(defaultLangId ?? -1)) {
    defaultLangId = input.languageIds[0];
  }
  return {
    websiteDefaultLangId: defaultLangId ?? input.fallbackDefaultLangId,
    websiteLanguageCount: input.languageIds.length,
  };
}

/**
 * Default website language (website.py:124-128 `_default_language`): the
 * partner default language when it is an active one, else the first active one.
 */
export function defaultLanguage(input: {
  partnerDefaultLangId: number | null;
  activeLangIds: readonly number[];
}): number | null {
  return input.partnerDefaultLangId || input.activeLangIds[0] || null;
}
