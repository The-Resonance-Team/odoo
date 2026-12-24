import { describe, expect, test } from 'bun:test';

import { VERSION_ROUTES, versionPayload } from '../index';

// Odoo 20 source: odoo-old/addons/rpc/controllers/__init__.py:23-29 and
// odoo/release.py version_info / version.

describe('version endpoint', () => {
  test('serves /web/version and /json/version', () => {
    expect([...VERSION_ROUTES]).toEqual(['/web/version', '/json/version']);
  });

  test('the payload carries version_info and version unchanged', () => {
    const versionInfo = [20, 0, 0, 'final', 0, ''] as const;
    expect(versionPayload(versionInfo, '20.0')).toEqual({
      version_info: versionInfo,
      version: '20.0',
    });
  });
});
