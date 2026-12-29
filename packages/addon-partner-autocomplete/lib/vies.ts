// Pure port of the VIES branch of Odoo 20 res.partner.autocomplete_by_vat.

export interface ViesResult {
  name?: string;
  valid?: boolean;
  address?: string;
  countryCode?: string;
  country_code?: string;
}

export function parseViesResult(
  viesResult: ViesResult | null | undefined,
  vat: unknown,
): Record<string, unknown>[] {
  if (!viesResult) return [];
  const name = viesResult.name;
  if (!(viesResult.valid && name && name !== '---')) return [];
  const address = String(viesResult.address || '')
    .split('\n')
    .filter((a) => Boolean(a && a.trim()));
  const street = address[0] ?? null;
  const zipCityRecord = address.slice(1).find((a) => /^\d/.test(a)) ?? null;
  let zip: unknown = null;
  let city: unknown = null;
  if (zipCityRecord) {
    const idx = zipCityRecord.indexOf(' ');
    if (idx >= 0) {
      zip = zipCityRecord.slice(0, idx);
      city = zipCityRecord.slice(idx + 1);
    } else {
      zip = zipCityRecord;
    }
  }
  const street2 = address.slice(1).find((a) => a !== zipCityRecord) ?? null;
  const data = {
    name,
    vat,
    street,
    street2,
    city,
    zip,
    country_code: viesResult.countryCode ?? viesResult.country_code,
  };
  return [data];
}

export function parseViesAutocomplete(
  viesResult: ViesResult | null | undefined,
  vat: unknown,
): Record<string, unknown>[] {
  return parseViesResult(viesResult, vat);
}

export const _parse_vies = parseViesResult;
