import { describe, expect, test } from 'bun:test';

import { RPC_DEPRECATION_NOTICE, rpcDeprecationNotice } from '../index';

// Odoo 20 source: odoo-old/addons/rpc/controllers/__init__.py:6-11; logged by
// controllers/jsonrpc.py:15 and controllers/xmlrpc.py:146,161.

describe('RPC_DEPRECATION_NOTICE', () => {
  test('names the three deprecated endpoints and the removal release', () => {
    expect(RPC_DEPRECATION_NOTICE).toContain(
      'The /xmlrpc, /xmlrpc/2 and /jsonrpc endpoints are deprecated in Odoo 19 and scheduled for removal in Odoo 22.',
    );
    expect(RPC_DEPRECATION_NOTICE).toContain(
      'https://www.odoo.com/documentation/latest/developer/reference/external_api.html#migrating-from-xml-rpc-json-rpc',
    );
  });

  test('is a template with one logger placeholder', () => {
    expect(RPC_DEPRECATION_NOTICE.match(/%s/g)).toHaveLength(1);
  });
});

describe('rpcDeprecationNotice', () => {
  test('interpolates the logger name as the log handler does', () => {
    const notice = rpcDeprecationNotice('odoo.addons.rpc.controllers.xmlrpc');
    expect(notice).toContain(
      'Mute this logger: --log-handler odoo.addons.rpc.controllers.xmlrpc:ERROR',
    );
    expect(notice).not.toContain('%s');
  });
});
