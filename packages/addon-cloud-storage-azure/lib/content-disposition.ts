// Pure port of the Content-Disposition helper.
// Source: odoo-old/odoo/http/stream.py
//   content_disposition :38-52
import { pythonQuote } from './python';

/** The RFC 6266 disposition types (odoo/http/stream.py:38-52). */
export type ContentDispositionType = 'attachment' | 'inline';

/**
 * `content_disposition` (odoo/http/stream.py:38-52): `{type};
 * filename*=UTF-8''{url_quote(filename, safe='', unsafe=...)}`. Werkzeug's
 * always-safe characters are the same as Python's quote, so an empty `safe`
 * is the exact equivalent of the Odoo call.
 */
export function contentDisposition(
  filename: string,
  dispositionType: ContentDispositionType = 'attachment',
): string {
  if (dispositionType !== 'attachment' && dispositionType !== 'inline') {
    throw new Error(`Invalid disposition_type: '${dispositionType}'`);
  }
  return `${dispositionType}; filename*=UTF-8''${pythonQuote(filename, '')}`;
}
