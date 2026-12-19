// SEO metadata and structured-data values, ported from Odoo 20
// addons/website/models/mixins.py (website.seo.metadata and
// website.structured_data.mixin) and addons/website/models/website.py.

import { parseUrl, urlJoin, urlUnsplit } from './urls';

/** `is_seo_optimized`: title, description and keywords are all set (mixins.py:33-36). */
export function computeIsSeoOptimized(input: {
  title: string | false | null | undefined;
  description: string | false | null | undefined;
  keywords: string | false | null | undefined;
}): boolean {
  return Boolean(input.title && input.description && input.keywords);
}

export interface WebsiteMetaDefaults {
  default_opengraph: Record<string, string>;
  default_twitter: Record<string, string>;
  default_meta_description?: string;
}

/**
 * Default OpenGraph and Twitter meta values (mixins.py:37-69
 * `_default_website_meta`): the page name prefixes the website name, the
 * website logo (or social image) is the default image, and og:url joins the
 * website domain (or request root) with the localized request path.
 */
export function defaultWebsiteMeta(input: {
  websiteName: string;
  recordName: string | null;
  hasSocialDefaultImage: boolean;
  domain: string | false | null;
  requestUrlRoot: string;
  requestPath: string;
  urlFor: (path: string) => string;
  imageUrl: (field: 'logo' | 'social_default_image') => string;
}): WebsiteMetaDefaults {
  const title =
    input.recordName !== null ? `${input.recordName} | ${input.websiteName}` : input.websiteName;
  const imageField = input.hasSocialDefaultImage ? 'social_default_image' : 'logo';
  return {
    default_opengraph: {
      'og:type': 'website',
      'og:title': title,
      'og:site_name': input.websiteName,
      'og:url': urlJoin(input.domain || input.requestUrlRoot, input.urlFor(input.requestPath)),
      'og:image': input.imageUrl(imageField),
    },
    default_twitter: {
      'twitter:card': 'summary_large_image',
    },
  };
}

/** Drop the scheme and host of an URL, keeping path, query and fragment (Python urlsplit/urlunsplit). */
export function stripUrlOrigin(url: string): string {
  const parts = parseUrl(url);
  return urlUnsplit({
    scheme: '',
    netloc: '',
    path: parts.path,
    query: parts.query,
    fragment: parts.fragment,
  });
}

export interface WebsiteMeta {
  opengraph_meta: Record<string, string>;
  twitter_meta: Record<string, string>;
  meta_description: string | false | null | undefined;
  default_meta_description: string | undefined;
}

/**
 * Final meta values (mixins.py:71-97 `get_website_meta`): custom title and
 * description replace the defaults, a custom OpenGraph image is stripped of its
 * origin, then the image is joined to the root URL, and Twitter reuses it.
 */
export function getWebsiteMeta(input: {
  rootUrl: string;
  defaultMeta: WebsiteMetaDefaults;
  metaTitle: string | false | null;
  metaDescription: string | false | null;
  metaOgImg: string | false | null;
  urlFor: (url: string) => string;
}): WebsiteMeta {
  const opengraph = { ...input.defaultMeta.default_opengraph };
  const twitter = { ...input.defaultMeta.default_twitter };
  if (input.metaTitle) {
    opengraph['og:title'] = input.metaTitle;
  }
  if (input.metaDescription) {
    opengraph['og:description'] = input.metaDescription;
  }
  const ogImage = input.metaOgImg ? stripUrlOrigin(input.metaOgImg) : null;
  opengraph['og:image'] = urlJoin(input.rootUrl, input.urlFor(ogImage || opengraph['og:image']));
  twitter['twitter:image'] = opengraph['og:image'];
  return {
    opengraph_meta: opengraph,
    twitter_meta: twitter,
    meta_description: input.metaDescription || input.defaultMeta.default_meta_description,
    default_meta_description: input.defaultMeta.default_meta_description,
  };
}

/**
 * Stored translation value of a SEO meta field (mixins.py:133-143
 * `get_website_meta_i18n_value`): '' without language or unknown field, the raw
 * value for a non-translated field, the translation otherwise.
 */
export function getWebsiteMetaI18nValue(input: {
  fieldName: string;
  langCode: string;
  fieldExists: boolean;
  isTranslated: boolean;
  isStored: boolean;
  value: string | false | null;
  translations: Record<string, Record<string, string>>;
}): string {
  if (!input.langCode || !input.fieldExists) {
    return '';
  }
  if (!input.isTranslated || !input.isStored) {
    return input.value || '';
  }
  return input.translations[input.fieldName]?.[input.langCode] || '';
}

/**
 * BreadcrumbList schema for ordered (name, relative URL) pairs (mixins.py:356-377
 * `_build_breadcrumb_jsonld`), with absolute items resolved against the base URL.
 */
export function buildBreadcrumbJsonld(input: {
  items: ReadonlyArray<readonly [string, string]>;
  baseUrl: string;
  urlFor: (url: string) => string;
}): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: input.items.map(([name, url], index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: urlJoin(input.baseUrl, input.urlFor(url)),
    })),
  };
}

/**
 * Bundle page schemas into a JSON-LD graph (mixins.py:325-344
 * `_render_jsonld`): falsy schemas are dropped and a BreadcrumbList is added
 * when there is more than one breadcrumb item.
 */
export function buildJsonld(input: {
  schemas: ReadonlyArray<Record<string, unknown> | false | null | undefined>;
  breadcrumbItems?: ReadonlyArray<readonly [string, string]>;
  baseUrl?: string;
  urlFor?: (url: string) => string;
}): { '@context': string; '@graph': Array<Record<string, unknown>> } | false {
  const graph = input.schemas.filter((schema): schema is Record<string, unknown> =>
    Boolean(schema),
  );
  if (!graph.length) {
    return false;
  }
  if (input.breadcrumbItems && input.breadcrumbItems.length > 1) {
    graph.push(
      buildBreadcrumbJsonld({
        items: input.breadcrumbItems,
        baseUrl: input.baseUrl ?? '',
        urlFor: input.urlFor ?? ((url) => url),
      }),
    );
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

/** Serialize a value like Python json.dumps (', ' and ': ' separators, unicode kept). */
function pythonJsonDumps(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(pythonJsonDumps).join(', ')}]`;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}: ${pythonJsonDumps(item)}`).join(', ')}}`;
  }
  return JSON.stringify(String(value));
}

const JSON_SCRIPTSAFE_MAPPER: Record<string, string> = {
  '&': '\\u0026',
  '<': '\\u003c',
  '>': '\\u003e',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

/**
 * Serialize the JSON-LD graph for an HTML script tag (mixins.py:325-344 with
 * odoo.tools.json.scriptsafe): Python-style JSON spacing, then unicode escapes
 * for <, >, & and the JS line separators to prevent XSS.
 */
export function renderJsonld(graph: Record<string, unknown> | false): string | false {
  if (!graph) {
    return false;
  }
  return pythonJsonDumps(graph).replace(
    /[<>&\u2028\u2029]/g,
    (char) => JSON_SCRIPTSAFE_MAPPER[char],
  );
}

/** PostalAddress schema from a partner address, or {} when no field is filled (mixins.py:428-447). */
export function buildPostalAddressJsonld(partner: {
  street?: string | false | null;
  street2?: string | false | null;
  city?: string | false | null;
  zip?: string | false | null;
  stateCode?: string | false | null;
  countryCode?: string | false | null;
}): Record<string, string> {
  const street = [partner.street, partner.street2].filter(Boolean).join(', ');
  const postal: Record<string, string> = {};
  const add = (key: string, value: string | false | null | undefined) => {
    if (value) {
      postal[key] = value;
    }
  };
  add('streetAddress', street);
  add('addressLocality', partner.city);
  add('postalCode', partner.zip);
  add('addressRegion', partner.stateCode);
  add('addressCountry', partner.countryCode);
  return Object.keys(postal).length ? { '@type': 'PostalAddress', ...postal } : {};
}

/**
 * ISO 8601 value of a date or datetime (mixins.py:449-466 `_to_iso_datetime`):
 * a Date is a UTC datetime with seconds precision, a string is already a date
 * and is returned as-is, anything falsy is null.
 */
export function toIsoDatetime(value: Date | string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return `${value.toISOString().slice(0, 19)}+00:00`;
  }
  return value;
}

/** Organization JSON-LD payload of the website (website.py:2704-2715 `_prepare_jsonld_vals`). */
export function prepareOrganizationJsonld(input: {
  baseUrl: string;
  name: string;
  websiteId: number;
}): Record<string, string> {
  return {
    '@type': 'Organization',
    '@id': `${input.baseUrl}/#organization`,
    name: input.name,
    url: input.baseUrl,
    logo: `${input.baseUrl}/web/image/website/${input.websiteId}/logo`,
  };
}
