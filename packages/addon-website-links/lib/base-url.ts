// Pure port of the `website` addon extension of `Base.get_base_url`, which the
// website_links short-URL host compute relies on.
// Source: odoo-old/addons/website/models/ir_model.py:9-47. The current
// website is `env.website` (odoo-old/odoo/orm/environments.py:308-314).

export interface WebsiteRef {
  readonly id?: number;
  /** `website.domain`; empty in Odoo is `False`. */
  readonly domain: string | false | null;
  /** `website.company_id.id`. */
  readonly companyId: number | false | null;
}

export interface CompanyRef {
  readonly id: number;
  /** `res.company.website_id`, computed as the company's first website. */
  readonly website?: WebsiteRef | null;
}

/** The fields of a record that `get_base_url` reads, when the model has them. */
export interface BaseUrlRecord {
  /** Model name; a website record gets its own `domain` shortcut. */
  readonly model: string;
  /** The record's `domain`, for a website record. */
  readonly domain?: string | false | null;
  /** The record's `website_id`, when the model has that field. */
  readonly website?: WebsiteRef | null;
  /** The record's `company_id`, when the model has that field. */
  readonly company?: CompanyRef | null;
}

export interface BaseUrlEnv {
  /** `env.website`: the website resolved from `website_id` in context. */
  readonly currentWebsite?: WebsiteRef | null;
  /** The `web.base.url` system parameter, the `super()` fallback. */
  readonly webBaseUrl: string;
}

/**
 * `Base.get_base_url` (website/models/ir_model.py:9-47), in Odoo's priority
 * order: a website record's own domain, the record's website domain, the
 * current website when it does not contradict the record's company, the
 * record company's website domain, then `web.base.url`.
 *
 * A missing field and an empty many2one behave alike here, exactly like
 * Odoo's `'company_id' in self` / `not self.company_id` pair. For a website
 * record whose domain is empty, Odoo falls through to `super()` on that same
 * record, so a company website can win over the current website: the port
 * keeps that.
 */
export function getBaseUrl(record: BaseUrlRecord | null, env: BaseUrlEnv): string {
  if (record?.model === 'website' && record.domain) {
    return record.domain;
  }
  if (record?.website?.domain) {
    return record.website.domain;
  }
  const currentWebsite = env.currentWebsite;
  if (
    currentWebsite?.domain &&
    (!record?.company || currentWebsite.companyId === record.company.id)
  ) {
    return currentWebsite.domain;
  }
  if (record?.company?.website?.domain) {
    return record.company.website.domain;
  }
  return env.webBaseUrl;
}
