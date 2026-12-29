// Port of the pure cache decisions in Odoo 20 api_doc's controller:
// Cache-Control parsing, ETag comparison, the cache key inputs, the cached
// index attachment name and the autovacuum filter. The HMAC, HTTP request and
// attachment storage stay with the caller.

/** Parse a Cache-Control header into directives; a bare directive maps to true. */
export function parseCacheControl(header: string | null | undefined): Map<string, string | true> {
  const directives = new Map<string, string | true>();
  if (!header) {
    return directives;
  }
  for (const part of header.split(',')) {
    const trimmed = part.trim();
    if (trimmed === '') {
      continue;
    }
    const equals = trimmed.indexOf('=');
    if (equals === -1) {
      directives.set(trimmed.toLowerCase(), true);
    } else {
      const key = trimmed.slice(0, equals).trim().toLowerCase();
      const value = trimmed
        .slice(equals + 1)
        .trim()
        .replace(/^"|"$/g, '');
      directives.set(key, value);
    }
  }
  return directives;
}

/** The controller's `parse_cache_control_header(...).no_cache` decision. */
export function isNoCache(header: string | null | undefined): boolean {
  return parseCacheControl(header).has('no-cache');
}

/**
 * The inputs of the index ETag HMAC: the registry sequence, the language and
 * the sorted user group ids. Odoo feeds these to hmac; the port exposes the
 * canonical tuple.
 */
export function docIndexCacheKey(
  registrySequence: number,
  lang: string,
  groupIds: readonly number[],
): { registrySequence: number; lang: string; groupIds: number[] } {
  return {
    registrySequence,
    lang,
    groupIds: [...groupIds].sort((a, b) => a - b),
  };
}

/** The cached index attachment filename, odoo-doc-index-{sequence}-{unique}.json. */
export function docIndexAttachmentName(registrySequence: number | string, unique: string): string {
  return `odoo-doc-index-${registrySequence}-${unique}.json`;
}

/** SQL LIKE 'odoo-doc-index-%-%.json' as a predicate. */
export function matchesDocIndexAttachmentName(name: string): boolean {
  return /^odoo-doc-index-.*-.*\.json$/.test(name);
}

/**
 * Port of _gc_doc_index's filter: an attachment of the index family is stale
 * when its sequence segment (split('-')[3]) is not the current sequence.
 */
export function isStaleDocIndexAttachment(
  name: string,
  registrySequence: number | string,
): boolean {
  if (!matchesDocIndexAttachmentName(name)) {
    return false;
  }
  return name.split('-')[3] !== String(registrySequence);
}

/**
 * HTTP ETag comparison behind werkzeug's is_resource_modified: no If-None-Match
 * means the resource is modified, "*" matches anything, and tags compare
 * weakly (W/ prefixes and quotes ignored).
 */
export function isNotModifiedByEtag(ifNoneMatch: string | null | undefined, etag: string): boolean {
  if (!ifNoneMatch) {
    return false;
  }
  const tags = ifNoneMatch
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag !== '');
  if (tags.includes('*')) {
    return true;
  }
  const normalize = (tag: string): string => tag.replace(/^W\//, '').replace(/^"|"$/g, '');
  const target = normalize(etag);
  return tags.some((tag) => normalize(tag) === target);
}

/**
 * Cache-Control the controller sends: no-store when the client asked for no
 * cache, otherwise private no-cache (revalidate, but never store shared).
 */
export function docIndexCacheControl(useCache: boolean): string {
  return useCache ? 'no-cache, private' : 'no-store';
}
