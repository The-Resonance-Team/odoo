// IRI to URI conversion.
// Source: werkzeug.urls.iri_to_uri (werkzeug 3.x), the function imported by
// Odoo 20 addons/website_payment/models/payment_provider.py:3 and called in
// `get_base_url` (:50-59).
//
// urllib.parse.quote leaves the unreserved characters and the given safe set
// unquoted and percent-encodes every other character as UTF-8. The IDNA step
// is approximated: labels are lowercased and punycode-encoded (RFC 3492)
// without the IDNA2003 nameprep mapping (docs/diff/website-payment.md).

import { punycodeEncode } from './punycode';
import { castAsInt } from './python-int';

/** Safe set of the path component (`iri_to_uri`). */
const PATH_SAFE = "%!$&'()*+,/:;=@";
/** Safe set of the query component. */
const QUERY_SAFE = "%!$&'()*+,/:;=?@";
/** Safe set of the fragment component. */
const FRAGMENT_SAFE = "%!#$&'()*+,/:;=?@";
/** Safe set of the user name and password. */
const AUTH_SAFE = "%!$&'()*+,;=";

/** Schemes for which urllib.parse.urlunsplit writes `//` even without a netloc. */
const USES_NETLOC = new Set([
  'ftp',
  'http',
  'gopher',
  'nntp',
  'telnet',
  'imap',
  'wais',
  'file',
  'mms',
  'https',
  'shttp',
  'snews',
  'prospero',
  'rtsp',
  'rtspu',
  'rsync',
  'svn',
  'svn+ssh',
  'sftp',
  'nfs',
  'git',
  'git+ssh',
  'ws',
  'wss',
  'phttp',
]);

interface SplitUrl {
  scheme: string;
  netloc: string;
  path: string;
  query: string;
  fragment: string;
}

/**
 * Convert an IRI to a URI.
 *
 * Werkzeug `iri_to_uri`: the URL is split, the path, query and fragment are
 * quoted with their own safe sets, the hostname is IDNA-encoded and the port
 * and credentials are normalized back into the netloc. Invalid IPv6 brackets
 * or ports raise as Python's `urlsplit` does.
 */
export function iriToUri(iri: string): string {
  const parts = splitUrl(iri);
  const path = quotePart(parts.path, PATH_SAFE);
  const query = quotePart(parts.query, QUERY_SAFE);
  const fragment = quotePart(parts.fragment, FRAGMENT_SAFE);

  const hostname = hostnameOf(parts.netloc);
  let netloc = hostname ? idnaHostname(hostname) : '';
  if (netloc.includes(':')) netloc = `[${netloc}]`;
  const port = portOf(parts.netloc);
  if (port) netloc = `${netloc}:${port}`;
  const { username, password } = userinfoOf(parts.netloc);
  if (username) {
    let auth = quotePart(username, AUTH_SAFE);
    if (password) auth = `${auth}:${quotePart(password, AUTH_SAFE)}`;
    netloc = `${auth}@${netloc}`;
  }

  return unsplitUrl({ scheme: parts.scheme, netloc, path, query, fragment });
}

/** urllib.parse.urlsplit for the components `iri_to_uri` reads. */
function splitUrl(url: string): SplitUrl {
  let rest = url.trimStart();
  let scheme = '';
  const colon = rest.indexOf(':');
  const candidate = colon === -1 ? '' : rest.slice(0, colon);
  if (colon > 0 && /^[A-Za-z]/.test(candidate) && [...candidate].every(isSchemeChar)) {
    scheme = candidate.toLowerCase();
    rest = rest.slice(colon + 1);
  }

  let netloc = '';
  if (rest.startsWith('//')) {
    let end = rest.length;
    for (const delimiter of ['/', '?', '#']) {
      const index = rest.indexOf(delimiter, 2);
      if (index !== -1 && index < end) end = index;
    }
    netloc = rest.slice(2, end);
    rest = rest.slice(end);
  }
  if (netloc.includes('[') !== netloc.includes(']')) throw new RangeError('Invalid IPv6 URL');

  let fragment = '';
  const hash = rest.indexOf('#');
  if (hash !== -1) {
    fragment = rest.slice(hash + 1);
    rest = rest.slice(0, hash);
  }
  let query = '';
  const question = rest.indexOf('?');
  if (question !== -1) {
    query = rest.slice(question + 1);
    rest = rest.slice(0, question);
  }
  return { scheme, netloc, path: rest, query, fragment };
}

function isSchemeChar(character: string): boolean {
  return /^[A-Za-z0-9+.-]$/.test(character);
}

/** urllib.parse.urlunsplit. */
function unsplitUrl(parts: SplitUrl): string {
  let { path } = parts;
  const { scheme, netloc, query, fragment } = parts;
  if (netloc || (scheme && USES_NETLOC.has(scheme) && !path.startsWith('//'))) {
    if (path && !path.startsWith('/')) path = `/${path}`;
    path = `//${netloc}${path}`;
  }
  let url = scheme ? `${scheme}:${path}` : path;
  if (query) url = `${url}?${query}`;
  if (fragment) url = `${url}#${fragment}`;
  return url;
}

/** urllib.parse.quote for one component. */
function quotePart(value: string, safe: string): string {
  let quoted = '';
  for (const character of value) {
    const codePoint = character.codePointAt(0) ?? 0;
    if (codePoint < 0x80 && (isUnreserved(codePoint) || safe.includes(character))) {
      quoted += character;
      continue;
    }
    for (const byte of utf8Bytes(codePoint)) {
      quoted += `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    }
  }
  return quoted;
}

function isUnreserved(codePoint: number): boolean {
  return (
    (codePoint >= 0x41 && codePoint <= 0x5a) ||
    (codePoint >= 0x61 && codePoint <= 0x7a) ||
    (codePoint >= 0x30 && codePoint <= 0x39) ||
    codePoint === 0x2d ||
    codePoint === 0x2e ||
    codePoint === 0x5f ||
    codePoint === 0x7e
  );
}

/** The UTF-8 bytes of a code point; lone surrogates raise like Python's encoder. */
function utf8Bytes(codePoint: number): number[] {
  if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
    throw new RangeError('a lone surrogate cannot be encoded as UTF-8');
  }
  if (codePoint < 0x80) return [codePoint];
  if (codePoint < 0x800) return [0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f)];
  if (codePoint < 0x10000) {
    return [0xe0 | (codePoint >> 12), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f)];
  }
  return [
    0xf0 | (codePoint >> 18),
    0x80 | ((codePoint >> 12) & 0x3f),
    0x80 | ((codePoint >> 6) & 0x3f),
    0x80 | (codePoint & 0x3f),
  ];
}

/** urllib.parse.SplitResult.hostname: lowercased, without brackets or port. */
function hostnameOf(netloc: string): string | null {
  let host = netloc.includes('@') ? netloc.slice(netloc.lastIndexOf('@') + 1) : netloc;
  if (host.startsWith('[')) {
    const close = host.indexOf(']');
    host = close === -1 ? host : host.slice(1, close);
  } else {
    const colon = host.indexOf(':');
    if (colon !== -1) host = host.slice(0, colon);
  }
  return host.toLowerCase() || null;
}

/** urllib.parse.SplitResult.port: validated, `0` allowed but later ignored. */
function portOf(netloc: string): number | null {
  let host = netloc.includes('@') ? netloc.slice(netloc.lastIndexOf('@') + 1) : netloc;
  let text: string | null = null;
  if (host.startsWith('[')) {
    const close = host.indexOf(']');
    if (close !== -1 && host[close + 1] === ':') text = host.slice(close + 2);
  } else {
    const colon = host.indexOf(':');
    if (colon !== -1) text = host.slice(colon + 1);
  }
  if (text === null) return null;
  const port = castAsInt(text);
  if (port === null) {
    throw new RangeError(`Port could not be cast to integer value as '${text}'`);
  }
  if (port < 0 || port > 65535) throw new RangeError('Port out of range 0-65535');
  return port;
}

/** urllib.parse.SplitResult.username and .password. */
function userinfoOf(netloc: string): { username: string | null; password: string | null } {
  if (!netloc.includes('@')) return { username: null, password: null };
  const userinfo = netloc.slice(0, netloc.lastIndexOf('@'));
  const colon = userinfo.indexOf(':');
  if (colon === -1) return { username: userinfo, password: null };
  return { username: userinfo.slice(0, colon), password: userinfo.slice(colon + 1) };
}

/** IDNA ToASCII, approximated by lowercased per-label punycode. */
function idnaHostname(hostname: string): string {
  return hostname
    .split('.')
    .map((label) => (isAscii(label) ? label : `xn--${punycodeEncode(label)}`))
    .join('.');
}

function isAscii(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    if (value.charCodeAt(index) > 0x7f) return false;
  }
  return true;
}
