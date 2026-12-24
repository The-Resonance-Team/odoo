import { describe, expect, test } from 'bun:test';

import {
  buildWsgiEnviron,
  PaperMuncherError,
  prepareResponseHeaders,
  type WsgiEnviron,
} from '../index';

// Odoo 20 source: odoo-old/addons/base_report_paper_muncher/paper_muncher.py
//   _handle_fallback :233-325, start_response :276-297.

const body = new TextEncoder().encode('abc');

function makeEnviron(overrides: Partial<Parameters<typeof buildWsgiEnviron>[0]> = {}): WsgiEnviron {
  return buildWsgiEnviron({
    method: 'GET',
    target: '/web/login?db=test',
    headers: [
      ['Content-Type', 'text/html'],
      ['Content-Length', '3'],
      ['X-Forwarded-Host', 'odoo.local'],
    ],
    body,
    serverSoftware: 'Odoo (test)',
    ...overrides,
  });
}

describe('buildWsgiEnviron', () => {
  test('builds the WSGI keys of _handle_fallback', () => {
    // paper_muncher.py:238-268.
    const environ = makeEnviron({ errors: 'stderr' });
    expect(environ.REQUEST_METHOD).toBe('GET');
    expect(environ.SCRIPT_NAME).toBe('');
    expect(environ.PATH_INFO).toBe('/web/login');
    expect(environ.QUERY_STRING).toBe('db=test');
    expect(environ.REQUEST_URI).toBe('/web/login?db=test');
    expect(environ.RAW_URI).toBe('/web/login?db=test');
    expect(environ.SERVER_PROTOCOL).toBe('HTTP/1.0');
    expect(environ.SERVER_SOFTWARE).toBe('Odoo (test)');
    expect(environ['wsgi.version']).toEqual([1, 0]);
    expect(environ['wsgi.url_scheme']).toBe('http');
    expect(environ['wsgi.input']).toBe(body);
    expect(environ['wsgi.multithread']).toBe(false);
    expect(environ['wsgi.multiprocess']).toBe(false);
    expect(environ['wsgi.run_once']).toBe(false);
    expect(environ['wsgi.errors']).toBe('stderr');
  });

  test('moves content headers out of HTTP_', () => {
    // :269-274: HTTP_CONTENT_TYPE/HTTP_CONTENT_LENGTH are popped.
    const environ = makeEnviron();
    expect(environ.CONTENT_TYPE).toBe('text/html');
    expect(environ.CONTENT_LENGTH).toBe('3');
    expect(environ['HTTP_CONTENT_TYPE']).toBeUndefined();
    expect(environ['HTTP_CONTENT_LENGTH']).toBeUndefined();
    expect(environ['HTTP_X_FORWARDED_HOST']).toBe('odoo.local');
  });

  test('keeps empty content headers out of the environ', () => {
    const environ = makeEnviron({
      headers: [
        ['Content-Type', ''],
        ['Content-Length', ''],
      ],
    });
    expect(environ.CONTENT_TYPE).toBeUndefined();
    expect(environ.CONTENT_LENGTH).toBeUndefined();
    expect(environ['HTTP_CONTENT_TYPE']).toBeUndefined();
  });

  test('no query string is empty', () => {
    expect(makeEnviron({ target: '/web' }).QUERY_STRING).toBe('');
  });

  test('percent-decodes the path as latin-1 and leaves the query raw', () => {
    // :238-241: unquote(path_quoted, 'latin-1'), query untouched.
    const environ = makeEnviron({ target: '/a%20b/%E9?x=%2F' });
    expect(environ.PATH_INFO).toBe('/a b/é');
    expect(environ.QUERY_STRING).toBe('x=%2F');
  });

  test('caller environ wins, like environ.update(self._wsgi_environ)', () => {
    // :274: the session/database headers override the request headers.
    const environ = makeEnviron({
      wsgiEnviron: { HTTP_HOST: 'example.test', HTTP_COOKIE: 'session_id=1', PATH_INFO: '/forced' },
    });
    expect(environ['HTTP_HOST']).toBe('example.test');
    expect(environ['HTTP_COOKIE']).toBe('session_id=1');
    expect(environ.PATH_INFO).toBe('/forced');
  });

  test('a non-absolute target fails the assertion', () => {
    // :235: assert request.target.startswith(b'/').
    expect(() => makeEnviron({ target: 'web' })).toThrow(PaperMuncherError);
  });
});

describe('prepareResponseHeaders', () => {
  const base = {
    status: '200 OK',
    date: 'Thu, 24 Dec 2026 12:00:00 GMT',
    serverAgent: 'Odoo Server',
  };

  test('normalizes names and adds Date and Server', () => {
    // start_response :276-297.
    const prepared = prepareResponseHeaders({
      ...base,
      headers: [
        ['content-type', 'text/html'],
        ['x-custom', '1'],
      ],
    });
    expect(prepared.statusCode).toBe(200);
    expect(prepared.headers).toEqual([
      ['Date', base.date],
      ['Content-Type', 'text/html'],
      ['X-Custom', '1'],
      ['Server', base.serverAgent],
    ]);
    expect(prepared.xSendfile).toBeNull();
  });

  test('keeps an existing Date and Server', () => {
    const prepared = prepareResponseHeaders({
      ...base,
      headers: [
        ['date', 'given'],
        ['server', 'given'],
      ],
    });
    expect(prepared.headers).toEqual([
      ['Date', 'given'],
      ['Server', 'given'],
    ]);
  });

  test('refuses Connection and Upgrade headers', () => {
    expect(() =>
      prepareResponseHeaders({ ...base, headers: [['Connection', 'keep-alive']] }),
    ).toThrow('the WSGI app cannot set the Connection header');
    expect(() => prepareResponseHeaders({ ...base, headers: [['Upgrade', 'websocket']] })).toThrow(
      'paper-muncher does not support websocket',
    );
  });

  test('an empty Connection value does not raise, as in Python', () => {
    const prepared = prepareResponseHeaders({ ...base, headers: [['Connection', '']] });
    expect(prepared.headers).toContainEqual(['Connection', '']);
  });

  test('X-Sendfile replaces Content-Length with the file size', () => {
    // :293-296: os.path.getsize(x_sendfile) is the caller's file read.
    const prepared = prepareResponseHeaders({
      ...base,
      headers: [
        ['Content-Length', '10'],
        ['X-Sendfile', '/tmp/file'],
      ],
      xSendfileSize: 42,
    });
    expect(prepared.xSendfile).toBe('/tmp/file');
    expect(prepared.headers).toContainEqual(['Content-Length', '42']);
  });

  test('X-Sendfile without Content-Length raises', () => {
    expect(() =>
      prepareResponseHeaders({ ...base, headers: [['X-Sendfile', '/tmp/file']], xSendfileSize: 1 }),
    ).toThrow(PaperMuncherError);
  });

  test('X-Sendfile without its size raises instead of writing zero', () => {
    expect(() =>
      prepareResponseHeaders({
        ...base,
        headers: [
          ['Content-Length', '1'],
          ['X-Sendfile', '/tmp/file'],
        ],
      }),
    ).toThrow(PaperMuncherError);
  });

  test('an invalid status raises', () => {
    expect(() => prepareResponseHeaders({ ...base, status: 'OK', headers: [] })).toThrow(
      PaperMuncherError,
    );
  });
});
