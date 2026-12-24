/** Language selection helpers from http_routing's ir.http and res.lang. */

export type LangLike = { code: string; urlCode: string };

/**
 * `get_nearest_lang`: an exact frontend language, else the first frontend
 * language sharing the short code (fr_BE finds fr_FR), else none.
 */
export function nearestLang(
  langCode: string | null | undefined,
  frontendLangCodes: readonly string[],
): string | null {
  if (!langCode) {
    return null;
  }
  if (frontendLangCodes.includes(langCode)) {
    return langCode;
  }
  const short = langCode.split('_')[0];
  if (!short) {
    return null;
  }
  return frontendLangCodes.find((code) => code.startsWith(short)) ?? null;
}

/**
 * `_get_default_lang`: the `ir.default` partner language when set, else the
 * first active language in code order. The caller reads the default and the
 * active languages.
 */
export function defaultLangCode(
  preferredLangCode: string | null | undefined,
  activeLangCodes: readonly string[],
): string | null {
  if (preferredLangCode) {
    return preferredLangCode;
  }
  return activeLangCodes[0] ?? null;
}

/**
 * `res.lang._get_frontend`: the active languages keyed by code, in the
 * caller's active-language order.
 */
export function frontendLangs<T extends { code: string }>(
  activeLangs: readonly T[],
): Record<string, T> {
  const byCode: Record<string, T> = {};
  for (const lang of activeLangs) {
    byCode[lang.code] = lang;
  }
  return byCode;
}

/** code -> url_code for active languages. */
export function urlCodesByLang(langs: readonly LangLike[]): Record<string, string> {
  const byCode: Record<string, string> = {};
  for (const lang of langs) {
    byCode[lang.code] = lang.urlCode;
  }
  return byCode;
}

/** url_code -> code for active languages (url_code is unique). */
export function langCodesByUrlCode(langs: readonly LangLike[]): Record<string, string> {
  const byUrlCode: Record<string, string> = {};
  for (const lang of langs) {
    byUrlCode[lang.urlCode] = lang.code;
  }
  return byUrlCode;
}

/**
 * `_url_lang`'s url code resolution: the language's url_code when the
 * frontend uses it, else the language code itself (e.g. `[lang]`).
 */
export function resolveLangUrlCode(
  langCode: string,
  urlCodeByCode: Readonly<Record<string, string>>,
  frontendUrlCodes: readonly string[],
): string {
  const urlCode = urlCodeByCode[langCode];
  return urlCode && frontendUrlCodes.includes(urlCode) ? urlCode : langCode;
}
