// Transaction reference computation.
// Source: Odoo 20 addons/payment/utils.py:116-143
// (`singularize_reference_prefix`) and
// addons/payment/models/payment_transaction.py:498-580
// (`_compute_reference`, `_compute_reference_prefix`).

/**
 * Format a UTC datetime as Odoo's `%Y%m%d%H%M%S` (14 characters).
 * `fields.Datetime.now()` is naive UTC, so UTC getters are used.
 */
function formatUtcTimestamp(now: Date): string {
  const pad = (value: number, length = 2): string => String(value).padStart(length, '0');
  return (
    pad(now.getUTCFullYear(), 4) +
    pad(now.getUTCMonth() + 1) +
    pad(now.getUTCDate()) +
    pad(now.getUTCHours()) +
    pad(now.getUTCMinutes()) +
    pad(now.getUTCSeconds())
  );
}

/**
 * Make a reference prefix more distinguishable by suffixing the UTC datetime.
 *
 * Odoo `singularize_reference_prefix` (utils.py:116-143): a null prefix
 * becomes "tx"; when `maxLength` is set the prefix is truncated so that the
 * separator and the 14-character datetime fit, and Odoo asserts there is
 * room for at least one prefix character. The result is not guaranteed
 * unique.
 */
export function singularizeReferencePrefix(
  now: Date,
  prefix?: string | null,
  separator = '-',
  maxLength?: number | null,
): string {
  let resolvedPrefix = prefix ?? 'tx';
  if (maxLength) {
    const datetimeLength = 14;
    const minimum = 1 + separator.length + datetimeLength;
    if (maxLength < minimum) {
      throw new RangeError(
        `maxLength must be at least ${minimum} for separator ${JSON.stringify(separator)}`,
      );
    }
    resolvedPrefix = resolvedPrefix.slice(0, maxLength - separator.length - datetimeLength);
  }
  return `${resolvedPrefix}${separator}${formatUtcTimestamp(now)}`;
}

/**
 * Odoo's ASCII transliteration of a prefix:
 * `unicodedata.normalize("NFKD", prefix).encode("ascii", "ignore")`
 * (payment_transaction.py:539).
 */
export function normalizeReferencePrefix(prefix: string): string {
  let ascii = '';
  for (const char of prefix.normalize('NFKD')) {
    if ((char.codePointAt(0) ?? 0) < 0x80) ascii += char;
  }
  return ascii;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * PostgreSQL `LIKE` matching for a pattern with `%` and `_` wildcards.
 * Odoo searches references with `("reference", "=like", f"{prefix}{separator}%")`
 * (payment_transaction.py:555-560); the prefix is not escaped there, so an
 * underscore in it matches any character, exactly as in SQL.
 */
export function matchesSqlLike(value: string, pattern: string): boolean {
  let regex = '^';
  for (const char of pattern) {
    if (char === '%') regex += '[\\s\\S]*';
    else if (char === '_') regex += '[\\s\\S]';
    else regex += escapeRegExp(char);
  }
  regex += '$';
  return new RegExp(regex).test(value);
}

export interface ComputeReferenceOptions {
  /** The custom prefix, if any. */
  readonly prefix?: string | null;
  /** The custom separator between prefix and sequence number. */
  readonly separator?: string;
  /** References already stored for the transaction model. */
  readonly existingReferences: readonly string[];
  /**
   * The result of the provider's `_compute_reference_prefix` override, when
   * no custom prefix was given.
   */
  readonly prefixFromValues?: string | null;
  /** The clock used when no prefix can be computed. */
  readonly now: Date;
}

/**
 * Compute a unique transaction reference.
 *
 * Odoo `_compute_reference` (payment_transaction.py:498-580):
 *
 * 1. a custom prefix is ASCII-transliterated;
 * 2. otherwise the prefix comes from `_compute_reference_prefix`, whose base
 *    implementation returns an empty string;
 * 3. otherwise a datetime-suffixed "tx" prefix is used;
 * 4. if the prefix itself already exists, the next free
 *    `{prefix}{separator}{n}` is chosen by scanning matching references with
 *    a regex (the SQL `LIKE` prefilter is reproduced by `matchesSqlLike`).
 */
export function computeReference(options: ComputeReferenceOptions): string {
  const separator = options.separator ?? '-';
  let prefix = options.prefix ?? '';
  if (prefix) prefix = normalizeReferencePrefix(prefix);
  if (!prefix) prefix = options.prefixFromValues ?? '';
  if (!prefix) prefix = singularizeReferencePrefix(options.now);

  if (!options.existingReferences.includes(prefix)) return prefix;

  const samePrefixReferences = options.existingReferences.filter((reference) =>
    matchesSqlLike(reference, `${prefix}${separator}%`),
  );
  const searchPattern = new RegExp(`^${escapeRegExp(prefix)}${escapeRegExp(separator)}(\\d+)$`);
  let maxSequenceNumber = 0;
  for (const existingReference of samePrefixReferences) {
    const result = searchPattern.exec(existingReference);
    if (result) {
      maxSequenceNumber = Math.max(maxSequenceNumber, Number(result[1]));
    }
  }
  return `${prefix}${separator}${maxSequenceNumber + 1}`;
}

/**
 * The base `_compute_reference_prefix` (payment_transaction.py:582-597)
 * returns an empty string; providers override it with document references.
 */
export function computeReferencePrefix(): string {
  return '';
}
