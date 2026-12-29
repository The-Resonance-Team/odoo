// Pure port of the website_partner res.users delegation.
// Source: odoo-old/addons/website_partner/models/res_users.py:9-11
// The SEO meta translation lookup itself (website seo metadata mixin, SQL)
// stays in the caller.

export interface WebsiteMetaI18nRequest {
  readonly model: string;
  readonly fieldName: string;
  readonly langCode: string;
}

/**
 * `get_website_meta_i18n_value` (res_users.py:9-11): a user carries no meta
 * value of its own and reads its partner's. Any other model keeps its own
 * lookup.
 */
export function delegateWebsiteMetaI18nValue(
  request: WebsiteMetaI18nRequest,
): WebsiteMetaI18nRequest {
  return {
    ...request,
    model: request.model === 'res.users' ? 'res.partner' : request.model,
  };
}
