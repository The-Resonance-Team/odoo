import { describe, expect, test } from 'bun:test';

import {
  docIndexAttachmentName,
  docIndexCacheControl,
  docIndexCacheKey,
  isNoCache,
  isNotModifiedByEtag,
  isStaleDocIndexAttachment,
  matchesDocIndexAttachmentName,
  parseCacheControl,
} from '../index';

// Odoo 20 source: addons/api_doc/controllers/api_doc.py doc_index :54-138
// (cache key, client cache, attachment name), _gc_doc_index in
// models/ir_attachment.py :9-24. Werkzeug's parse_cache_control_header and
// is_resource_modified are the external helpers the controller calls.

describe('Cache-Control parsing', () => {
  test('a missing header has no directives', () => {
    expect(parseCacheControl(null).size).toBe(0);
  });

  test('bare and valued directives are split, case-insensitively', () => {
    const directives = parseCacheControl('No-Cache, Max-Age=0, private');
    expect(directives.get('no-cache')).toBe(true);
    expect(directives.get('max-age')).toBe('0');
    expect(directives.get('private')).toBe(true);
  });

  test('quoted values lose their quotes', () => {
    expect(parseCacheControl('no-cache="Set-Cookie"').get('no-cache')).toBe('Set-Cookie');
  });

  test('no_cache only looks at the no-cache directive', () => {
    expect(isNoCache('no-cache')).toBe(true);
    expect(isNoCache('max-age=0, no-cache')).toBe(true);
    expect(isNoCache('no-store')).toBe(false);
    expect(isNoCache(undefined)).toBe(false);
  });
});

describe('index cache key and attachment name', () => {
  test('group ids are sorted and not shared with the caller', () => {
    const groupIds = [7, 2, 9];
    const key = docIndexCacheKey(12, 'en_US', groupIds);
    expect(key).toEqual({ registrySequence: 12, lang: 'en_US', groupIds: [2, 7, 9] });
    expect(key.groupIds).not.toBe(groupIds);
  });

  test('the attachment name carries the registry sequence and the unique token', () => {
    expect(docIndexAttachmentName(12, 'abc')).toBe('odoo-doc-index-12-abc.json');
  });

  test('only the index attachment family matches', () => {
    expect(matchesDocIndexAttachmentName('odoo-doc-index-12-abc.json')).toBe(true);
    expect(matchesDocIndexAttachmentName('odoo-doc-index-12.json')).toBe(false);
    expect(matchesDocIndexAttachmentName('other.json')).toBe(false);
  });

  test('an attachment of another registry sequence is stale', () => {
    expect(isStaleDocIndexAttachment('odoo-doc-index-11-abc.json', 12)).toBe(true);
    expect(isStaleDocIndexAttachment('odoo-doc-index-12-abc.json', 12)).toBe(false);
    expect(isStaleDocIndexAttachment('odoo-doc-index-12-abc.json', '12')).toBe(false);
    expect(isStaleDocIndexAttachment('not-an-index.json', 12)).toBe(false);
  });

  test('cache control is no-store or private no-cache', () => {
    expect(docIndexCacheControl(false)).toBe('no-store');
    expect(docIndexCacheControl(true)).toBe('no-cache, private');
  });
});

describe('ETag comparison', () => {
  test('no If-None-Match means modified', () => {
    expect(isNotModifiedByEtag(null, '"abc"')).toBe(false);
    expect(isNotModifiedByEtag('', '"abc"')).toBe(false);
  });

  test('matching tags are not modified', () => {
    expect(isNotModifiedByEtag('"abc"', '"abc"')).toBe(true);
    expect(isNotModifiedByEtag('"abc"', 'abc')).toBe(true);
    expect(isNotModifiedByEtag('W/"abc"', '"abc"')).toBe(true);
  });

  test('a list matches any of its tags and * matches all', () => {
    expect(isNotModifiedByEtag('"x", "abc"', '"abc"')).toBe(true);
    expect(isNotModifiedByEtag('*', '"abc"')).toBe(true);
    expect(isNotModifiedByEtag('"x"', '"abc"')).toBe(false);
  });
});
