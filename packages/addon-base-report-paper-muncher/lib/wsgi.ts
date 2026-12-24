// Pure ports of the WSGI bridge Odoo runs inside the paper-muncher server.
// Source: odoo-old/addons/base_report_paper_muncher/paper_muncher.py
//   _handle_fallback :233-325, including start_response :276-297
// Calling Odoo's router, reading X-Sendfile, h11 and the socket stay with the
// caller; these functions decide the environ and the response headers.

import { PaperMuncherError } from './errors';
import { normalizeHeader, type Header } from './protocol';

export type WsgiVersion = readonly [major: number, minor: number];

export interface WsgiEnviron {
  readonly REQUEST_METHOD: string;
  readonly SCRIPT_NAME: string;
  readonly PATH_INFO: string;
  readonly QUERY_STRING: string;
  readonly REQUEST_URI: string;
  readonly RAW_URI: string;
  readonly SERVER_PROTOCOL: string;
  readonly SERVER_SOFTWARE: string;
  readonly 'wsgi.version': WsgiVersion;
  readonly 'wsgi.url_scheme': string;
  readonly 'wsgi.input': Uint8Array;
  readonly 'wsgi.multithread': boolean;
  readonly 'wsgi.multiprocess': boolean;
  readonly 'wsgi.run_once': boolean;
  readonly CONTENT_TYPE?: string;
  readonly CONTENT_LENGTH?: string;
  readonly [key: string]: unknown;
}

export interface WsgiRequestInput {
  readonly method: string;
  readonly target: string;
  readonly headers: readonly (readonly [name: string, value: string])[];
  readonly body: Uint8Array;
  readonly serverSoftware: string;
  /** `self._wsgi_environ`: host/cookie or database headers set by the caller. */
  readonly wsgiEnviron?: Readonly<Record<string, unknown>> | null;
  /** `wsgi.errors` (Odoo passes sys.stderr); omitted when undefined. */
  readonly errors?: unknown;
}

// urllib.parse.unquote(value, 'latin-1'): %XX bytes and the UTF-8 bytes of the
// literal characters, decoded one byte per code point.
function unquoteLatin1(value: string): string {
  const bytes: number[] = [];
  const encoder = new TextEncoder();
  const characters = [...value];
  for (let index = 0; index < characters.length;) {
    const character = characters[index] ?? '';
    const hex = `${characters[index + 1] ?? ''}${characters[index + 2] ?? ''}`;
    if (character === '%' && /^[0-9a-fA-F]{2}$/.test(hex)) {
      bytes.push(Number.parseInt(hex, 16));
      index += 3;
      continue;
    }
    for (const byte of encoder.encode(character)) bytes.push(byte);
    index += 1;
  }
  let result = '';
  for (const byte of bytes) result += String.fromCharCode(byte);
  return result;
}

/**
 * The environ Odoo builds in `_handle_fallback` (paper_muncher.py:233-274).
 * Header values arrive as strings; the latin-1 byte decoding of the wire
 * values is the caller's.
 */
export function buildWsgiEnviron(request: WsgiRequestInput): WsgiEnviron {
  if (!request.target.startsWith('/')) {
    throw new PaperMuncherError(
      `request target must start with '/': ${request.target}`,
      'protocol',
    );
  }
  const queryIndex = request.target.indexOf('?');
  const pathQuoted = queryIndex === -1 ? request.target : request.target.slice(0, queryIndex);
  const query = queryIndex === -1 ? '' : request.target.slice(queryIndex + 1);

  const environ: Record<string, unknown> = {
    REQUEST_METHOD: request.method,
    SCRIPT_NAME: '',
    PATH_INFO: unquoteLatin1(pathQuoted),
    QUERY_STRING: query,
    REQUEST_URI: request.target,
    RAW_URI: request.target,
    SERVER_PROTOCOL: 'HTTP/1.0',
    SERVER_SOFTWARE: request.serverSoftware,
    'wsgi.version': [1, 0],
    'wsgi.url_scheme': 'http',
    'wsgi.input': request.body,
    'wsgi.multithread': false,
    'wsgi.multiprocess': false,
    'wsgi.run_once': false,
  };
  if (request.errors !== undefined) environ['wsgi.errors'] = request.errors;

  const headers: Record<string, string> = {};
  for (const [name, value] of request.headers) {
    headers[`HTTP_${name.toUpperCase().replace(/-/g, '_')}`] = value;
  }
  // Python pops the key first, then only sets the environ value when truthy.
  const contentType = headers['HTTP_CONTENT_TYPE'];
  delete headers['HTTP_CONTENT_TYPE'];
  if (contentType) environ['CONTENT_TYPE'] = contentType;
  const contentLength = headers['HTTP_CONTENT_LENGTH'];
  delete headers['HTTP_CONTENT_LENGTH'];
  if (contentLength) environ['CONTENT_LENGTH'] = contentLength;
  Object.assign(environ, headers, request.wsgiEnviron ?? {});
  return environ as WsgiEnviron;
}

export interface PrepareResponseInput {
  /** The WSGI status line, e.g. '200 OK'. */
  readonly status: string;
  readonly headers: readonly (readonly [name: string, value: string])[];
  /** The Date header value to add when the app did not set one. */
  readonly date: string;
  readonly serverAgent: string;
  /** `os.path.getsize(x_sendfile)`; required when X-Sendfile is returned. */
  readonly xSendfileSize?: number | null;
}

export interface PreparedResponse {
  readonly statusCode: number;
  readonly headers: readonly Header[];
  readonly xSendfile: string | null;
}

/**
 * Odoo's `start_response` header handling (paper_muncher.py:276-297):
 * normalize names, refuse Connection and Upgrade, default Date and Server,
 * and replace Content-Length with the size of an X-Sendfile target.
 */
export function prepareResponseHeaders(input: PrepareResponseInput): PreparedResponse {
  const [statusText] = input.status.split(' ', 1);
  const statusCode = Number.parseInt(statusText ?? '', 10);
  if (Number.isNaN(statusCode)) {
    throw new PaperMuncherError(`invalid WSGI status: ${input.status}`, 'protocol');
  }

  const headers: Header[] = input.headers.map(([name, value]) => [normalizeHeader(name), value]);
  const findHeader = (name: string): string | null =>
    headers.find(([header]) => header === name)?.[1] ?? null;

  if (findHeader('Connection')) {
    throw new PaperMuncherError('the WSGI app cannot set the Connection header', 'protocol');
  }
  if (findHeader('Upgrade')) {
    throw new PaperMuncherError('paper-muncher does not support websocket', 'protocol');
  }
  if (!findHeader('Date')) headers.unshift(['Date', input.date]);
  if (!findHeader('Server')) headers.push(['Server', input.serverAgent]);

  const xSendfile = findHeader('X-Sendfile');
  if (xSendfile) {
    const index = headers.findIndex(([header]) => header === 'Content-Length');
    if (index === -1) {
      throw new PaperMuncherError('X-Sendfile without Content-Length', 'protocol');
    }
    if (input.xSendfileSize === undefined || input.xSendfileSize === null) {
      throw new PaperMuncherError('X-Sendfile size is required', 'protocol');
    }
    headers[index] = ['Content-Length', String(input.xSendfileSize)];
  }

  return { statusCode, headers, xSendfile };
}
