// Pure ports of the paper-muncher HTTP protocol decisions.
// Source: odoo-old/addons/base_report_paper_muncher/paper_muncher.py
//   constants :34-40
//   _process_request :177-196
//   _handle_get :198-212
//   _handle_put :214-231
//   _remaining_time :351-361
//   _normalize_header :363-365
// The h11 connection, subprocess pipes, selectors and file writes stay with
// the caller; these functions decide what the caller does with them.

import { PaperMuncherError } from './errors';

export const WRITE_TIMEOUT = 15; // seconds
export const SERVE_TIMEOUT = 15 * 60; // 15 minutes
export const CHUNK_SIZE = 8192; // 8kiB, buffer size of paper-muncher
export const MAX_INCOMPLETE_EVENT_SIZE = 8192; // 8kiB
export const OUTPUT_PATH = '/paper-muncher/output.pdf';
export const PDF_MAGIC = '%PDF-';

// GET_DOCUMENT_RE (paper_muncher.py:40), matched against the request target.
// Python's '$' also matches before one trailing newline; an h11 request target
// cannot contain one, so the plain anchor is exact on the wire.
const GET_DOCUMENT_RE = /^\/paper-muncher\/(header|footer|\.|[0-9]+)\.(?:html|xhtml|xml)$/;

/** The Date header Odoo writes with `format_datetime(..., usegmt=True)`. */
export function httpDate(date: Date): string {
  return date.toUTCString();
}

/** `body.startswith(b'%PDF-')`: the PUT payload check of `_handle_put`. */
export function isPdfPayload(value: string | Uint8Array): boolean {
  const prefix =
    typeof value === 'string'
      ? value
      : new TextDecoder().decode(value.subarray(0, PDF_MAGIC.length));
  return prefix.startsWith(PDF_MAGIC);
}

/** `_remaining_time` (paper_muncher.py:351-361): at least one second, or raise. */
export function remainingTime(deadline: number, now: number): number {
  const remaining = deadline - now;
  if (remaining <= 0) {
    throw new PaperMuncherError('Timeout', 'timeout');
  }
  return Math.max(1, remaining);
}

/**
 * `_normalize_header` (paper_muncher.py:363-365): dash to space, Python
 * `str.title()`, space back to dash. Odoo returns ASCII bytes; the port
 * returns the string and the caller encodes it.
 */
export function normalizeHeader(header: string): string {
  return pythonTitle(header.replace(/-/g, ' ')).replace(/ /g, '-');
}

// Python str.title(): uppercase after an uncased character, lowercase after a
// cased one. Header names are ASCII, where this is exactly Odoo's behavior.
function pythonTitle(value: string): string {
  let previousCased = false;
  let result = '';
  for (const character of value) {
    const cased = character.toLowerCase() !== character.toUpperCase();
    result += cased
      ? previousCased
        ? character.toLowerCase()
        : character.toUpperCase()
      : character;
    previousCased = cased;
  }
  return result;
}

export interface DocumentTargetMatch {
  /** The matched path component: 'header', 'footer', '.' or a number. */
  readonly raw: string;
}

/** `GET_DOCUMENT_RE.match(target)` (paper_muncher.py:178). */
export function matchDocumentTarget(target: string): DocumentTargetMatch | null {
  const match = GET_DOCUMENT_RE.exec(target);
  return match ? { raw: match[1] ?? '' } : null;
}

export type DocumentTarget =
  | { readonly kind: 'header' }
  | { readonly kind: 'footer' }
  | { readonly kind: 'document'; readonly index: number };

/**
 * The `int(match[1])` and header/footer selection of
 * `_process_request` (paper_muncher.py:178-185). The regex also accepts a
 * literal '.', which Odoo's `int` rejects; so does this.
 */
export function planDocumentTarget(match: DocumentTargetMatch): DocumentTarget {
  if (match.raw === 'header') return { kind: 'header' };
  if (match.raw === 'footer') return { kind: 'footer' };
  if (!/^[0-9]+$/.test(match.raw)) {
    throw new PaperMuncherError(`invalid document index: ${match.raw}`, 'protocol');
  }
  return { kind: 'document', index: Number.parseInt(match.raw, 10) };
}

export interface PaperMuncherRequest {
  readonly method: string;
  readonly target: string;
}

export type PaperMuncherRequestPlan =
  | { readonly kind: 'document'; readonly target: DocumentTarget }
  | { readonly kind: 'output' }
  | { readonly kind: 'fallback' };

/** The routing decision of `_process_request` (paper_muncher.py:177-196). */
export function planPaperMuncherRequest(request: PaperMuncherRequest): PaperMuncherRequestPlan {
  if (request.method === 'GET') {
    const match = matchDocumentTarget(request.target);
    if (match) return { kind: 'document', target: planDocumentTarget(match) };
  } else if (request.method === 'PUT' && request.target === OUTPUT_PATH) {
    return { kind: 'output' };
  }
  return { kind: 'fallback' };
}

export interface DocumentSelection {
  readonly documents: readonly string[];
  readonly target: DocumentTarget;
  readonly header?: string;
  readonly footer?: string;
}

/**
 * The document lookup of `_process_request` (paper_muncher.py:179-185):
 * header, footer or the indexed body. An out-of-range index is Odoo's
 * IndexError.
 */
export function selectDocument(selection: DocumentSelection): string {
  switch (selection.target.kind) {
    case 'header':
      return selection.header ?? '';
    case 'footer':
      return selection.footer ?? '';
    case 'document': {
      const document: string | undefined = selection.documents[selection.target.index];
      if (document === undefined) {
        throw new PaperMuncherError(
          `document index out of range: ${selection.target.index}`,
          'protocol',
        );
      }
      return document;
    }
  }
}

export type Header = readonly [name: string, value: string];

export interface DocumentResponseHeaderInput {
  readonly contentLength: number;
  readonly date: string;
  readonly serverSoftware: string;
}

/** The response headers of `_handle_get` (paper_muncher.py:198-212). */
export function documentResponseHeaders(input: DocumentResponseHeaderInput): Header[] {
  return [
    ['Date', input.date],
    ['Content-Length', String(input.contentLength)],
    ['Content-Type', 'text/html; charset=utf-8'],
    ['Server', input.serverSoftware],
  ];
}

export interface OutputResponseHeaderInput {
  readonly date: string;
  readonly serverAgent: string;
}

/** The response headers of `_handle_put` (paper_muncher.py:214-231). */
export function outputResponseHeaders(input: OutputResponseHeaderInput): Header[] {
  return [
    ['Date', input.date],
    ['Server', input.serverAgent],
    ['Content-Length', '0'],
    ['Connection', 'close'],
  ];
}
