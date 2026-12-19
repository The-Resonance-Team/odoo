/** Comment marking a webclient (JavaScript) translation (odoo/tools/translate.py:68). */
export const JAVASCRIPT_TRANSLATION_COMMENT = 'odoo-javascript';

/**
 * Port of `get_base_langs` (odoo/tools/translate.py:2416-2427): the base
 * language first, then the extra base languages (es_419 for non-peninsular
 * Spanish, zh_TW for Hong Kong Chinese) and finally the full locale.
 */
export function getBaseLangs(lang: string): string[] {
  const baseLang = lang.split('_')[0];
  const langs = [baseLang];
  if (baseLang === 'es' && lang !== 'es_ES' && lang !== 'es_419') {
    langs.push('es_419');
  }
  if (lang === 'zh_HK') {
    langs.push('zh_TW');
  }
  if (lang !== baseLang) {
    langs.push(lang);
  }
  return langs;
}

/**
 * `_get_imported_module_translations_for_webclient` falls back to the context
 * language then en_US (ir_module.py:628-631).
 */
export function defaultTranslationLang(lang: string | undefined, contextLang?: string): string {
  return lang || contextLang || 'en_US';
}

export interface TranslationRow {
  value?: string;
  comments?: readonly string[];
}

/**
 * The filter of imported-module webclient translations
 * (ir_module.py:633-634): a non-empty value whose comments mention the
 * JavaScript translation marker.
 */
export function isJavascriptTranslation(row: TranslationRow): boolean {
  return Boolean(row.value) && (row.comments ?? []).includes(JAVASCRIPT_TRANSLATION_COMMENT);
}

export interface WebclientTranslations {
  messages: { id: string; string: string }[];
}

/**
 * The payload returned to the webclient (ir_module.py:655-660): one
 * `{id, string}` message per translation, in insertion order. Odoo returns a
 * tuple; this port returns an array.
 */
export function webclientTranslationMessages(
  translations: ReadonlyMap<string, string> | Readonly<Record<string, string>>,
): WebclientTranslations {
  const entries =
    translations instanceof Map ? [...translations.entries()] : Object.entries(translations);
  return { messages: entries.map(([id, string]) => ({ id, string })) };
}

export interface TranslationExtractionMethod {
  extractMethod: string;
  keywords: Record<string, null>;
}

/**
 * The babel extractor chosen for an imported static resource
 * (ir_module.py:694-700): `_t` JavaScript for .js URLs, QWeb extraction for
 * everything else.
 */
export function translationExtractionMethod(url: string): TranslationExtractionMethod {
  if (url.endsWith('js')) {
    return { extractMethod: 'odoo.tools.babel:extract_javascript', keywords: { _t: null } };
  }
  return { extractMethod: 'odoo.tools.translate:babel_extract_qweb', keywords: {} };
}

/** The path shown in translation comments: `addons{url}` (ir_module.py:701). */
export function translationDisplayPath(url: string): string {
  return `addons${url}`;
}

/**
 * SQL LIKE patterns selecting the imported module's JavaScript and XML static
 * resources (ir_module.py:679-682). Underscores are escaped because they are
 * LIKE wildcards; the query itself is out of scope.
 */
export function resourceAttachmentPatterns(moduleName: string): { js: string; xml: string } {
  const escaped = moduleName.replaceAll('_', '\\_');
  return {
    js: `/${escaped}/static/src/%.js`,
    xml: `/${escaped}/static/src/%.xml`,
  };
}
