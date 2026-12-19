// Language code resolution for provider payloads.
// Source: Odoo 20 addons/payment/utils.py:194-215
// (`get_language_code`).

/**
 * Return the language code corresponding to a language tag.
 *
 * Odoo `get_language_code` (utils.py:194-215): use the exact `lang` match
 * first, then the country part before the first underscore, then the
 * `fallback` key. A missing fallback returns `undefined` (Python `None`).
 */
export function getLanguageCode(
  lang: string,
  mapping: Readonly<Record<string, string>>,
  fallback = 'en',
): string | undefined {
  const own = (key: string): string | undefined =>
    Object.hasOwn(mapping, key) ? mapping[key] : undefined;
  let languageCode = own(lang);
  if (!languageCode) {
    const countryCode = lang.split('_')[0] ?? '';
    languageCode = own(countryCode);
  }
  if (!languageCode) languageCode = own(fallback);
  return languageCode;
}
