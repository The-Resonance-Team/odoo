// The translation-dictionary merge of the mail plugin controller.
// Source: odoo-old/addons/mail_plugin/controllers/mail_plugin.py (pinned
// 67611077d3ee): _prepare_translations :236-246.

/** One `ir.translation` message of the webclient translation payload. */
export interface TranslationMessage {
  readonly id: string;
  readonly string: string;
}

/** `translations_per_module[module]`: a module section of the payload. */
export interface ModuleTranslation {
  readonly messages?: readonly TranslationMessage[];
}

export type ModuleTranslations = Readonly<Record<string, ModuleTranslation | undefined>>;

/**
 * `_prepare_translations()` (:236-246): for each whitelisted module, merge
 * its message list into one `{message id: translated string}` dictionary.
 * The language lookup and `_get_translations_for_webclient` are the caller's;
 * later modules (and later messages) win, as with `dict.update`.
 */
export function mergeTranslations(
  translationsPerModule: ModuleTranslations,
  modules: readonly string[],
): Record<string, string> {
  const translations: Record<string, string> = {};
  for (const moduleName of modules) {
    const messages = translationsPerModule[moduleName]?.messages ?? [];
    for (const message of messages) {
      translations[message.id] = message.string;
    }
  }
  return translations;
}
