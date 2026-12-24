/** QWeb environment values from http_routing's ir.qweb override. */

/**
 * `_prepare_environment` additions: QWeb value name -> ir.http method.
 * The caller resolves each method on its ir.http record.
 */
export const HTTP_QWEB_HELPERS: readonly (readonly [string, string])[] = [
  ['slug', '_slug'],
  ['unslug_url', '_unslug_url'],
  ['url_for', '_url_for'],
  ['url_localized', '_url_localized'],
] as const;
