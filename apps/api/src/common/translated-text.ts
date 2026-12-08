/**
 * Odoo stores translated text fields as JSON objects keyed by language code
 * ({"en_US": "Vietnam", "vi_VN": "Việt Nam"}). The read services take a
 * language and resolve the stored value with a deterministic fallback:
 * the requested language, then en_US, then the first string value in sorted
 * key order. A plain string is already resolved.
 *
 * Unknown: Odoo's exact JSON translation fallback chain (ORM language
 * negotiation and source-term fallback) is not modelled here.
 */
export function resolveTranslatedText(value: unknown, language = 'en_US'): string | null {
  if (typeof value === 'string') return value;
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const requested = record[language];
  if (typeof requested === 'string') return requested;
  const english = record.en_US;
  if (typeof english === 'string') return english;
  for (const key of Object.keys(record).sort()) {
    const candidate = record[key];
    if (typeof candidate === 'string') return candidate;
  }
  return null;
}
