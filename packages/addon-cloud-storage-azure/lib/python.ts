// Pure ports of the Python string and datetime formatting the Azure addon
// relies on.
// Sources: odoo-old/addons/cloud_storage_azure/models/ir_attachment.py (`:5`
// imports `unquote, quote`; `:76` unquotes the blob name; `:83` quotes it),
// odoo-old/addons/cloud_storage_azure/utils/cloud_storage_azure_utils.py
// (`:13` imports `quote`; `:30-31` formats datetimes; `:171` quotes the token
// values) and odoo-old/odoo/http/stream.py (`:52` quotes the content
// disposition file name).

const ALWAYS_SAFE = /^[A-Za-z0-9_.~-]$/;

/**
 * `urllib.parse.quote(value, safe)` (ir_attachment.py:83, utils:171,
 * odoo/http/stream.py:52): letters, digits and `_.-~` are always kept, the
 * characters of `safe` are kept too, and every other character is encoded as
 * its UTF-8 bytes in uppercase percent escapes.
 *
 * Python's default `safe='/'` is why a blob name keeps its slashes
 * (ir_attachment.py:83); the content disposition passes `safe=''`
 * (odoo/http/stream.py:52).
 */
export function pythonQuote(value: string, safe = '/'): string {
  const safeCharacters = new Set(safe);
  let quoted = '';
  for (const character of value) {
    if (ALWAYS_SAFE.test(character) || safeCharacters.has(character)) {
      quoted += character;
      continue;
    }
    for (const byte of new TextEncoder().encode(character)) {
      quoted += `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    }
  }
  return quoted;
}

/**
 * `urllib.parse.unquote(value)` (ir_attachment.py:76): each run of valid
 * `%XX` escapes is decoded as UTF-8 with the replacement error handler;
 * malformed escapes are kept verbatim and `+` is not a space.
 */
export function pythonUnquote(value: string): string {
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const percentRun = /(?:%[0-9a-fA-F]{2})+/g;
  let unquoted = '';
  let lastIndex = 0;
  for (const match of value.matchAll(percentRun)) {
    unquoted += value.slice(lastIndex, match.index);
    const bytes = Uint8Array.from(
      match[0].match(/%[0-9a-fA-F]{2}/g)!.map((escape) => Number.parseInt(escape.slice(1), 16)),
    );
    unquoted += decoder.decode(bytes);
    lastIndex = match.index! + match[0].length;
  }
  return unquoted + value.slice(lastIndex);
}

/** `datetime.strftime('%Y-%m-%dT%H:%M:%SZ')` (utils:30-31), in UTC. */
export function formatUtcDatetime(value: Date): string {
  const pad = (part: number) => String(part).padStart(2, '0');
  return (
    `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}` +
    `T${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}Z`
  );
}

/**
 * `str(datetime.now(timezone.utc))` (res_config_settings.py:67), used only to
 * make the setup blob name unique: `YYYY-MM-DD HH:MM:SS.ffffff+00:00`. A
 * JavaScript Date has millisecond precision, so the microseconds are the
 * milliseconds padded to six digits.
 */
export function formatPythonDatetimeUtc(value: Date): string {
  const pad = (part: number) => String(part).padStart(2, '0');
  const microseconds = String(value.getUTCMilliseconds() * 1000).padStart(6, '0');
  return (
    `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())} ` +
    `${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}.` +
    `${microseconds}+00:00`
  );
}

/**
 * The inverse of `formatUtcDatetime`, as `datetime.strptime(value,
 * '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)` (ir_attachment.py:40).
 * Odoo raises `ValueError` for a malformed value; here `null` means the value
 * cannot be parsed and the caller refetches instead of crashing.
 */
export function parseUtcDatetime(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/.exec(value);
  if (!match) {
    return null;
  }
  const [, year, month, day, hour, minute, second] = match;
  const date = new Date(
    Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second),
    ),
  );
  return Number.isNaN(date.getTime()) ? null : date;
}
