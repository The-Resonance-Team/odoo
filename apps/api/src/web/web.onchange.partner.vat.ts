import type { PrismaService } from '@odoo/pkg-db';

import { isRecord } from './web.read.group';

/** Country codes of the EU and EU_PREFIX country groups (res_country_data.xml:1714-1737). */
export interface PartnerVatGroupCodes {
  readonly eu: ReadonlySet<string>;
  readonly euPrefix: ReadonlySet<string>;
}

const EU_EXTRA_VAT_CODES_INV: Readonly<Record<string, string>> = { EL: 'GR', XI: 'GB' };
const EU_VAT_UNPREFIXED = new Set(['RO', 'HU', 'DE']);
const SPLIT_VAT_EXCLUDED = new Set(['CH', 'RO', 'RS', 'SM', 'US']);

/**
 * split_vat (odoo/tools/business_data.py:34-73): the two-letter alphabetic VAT
 * prefix and the number without it. Odoo tries stdnum's country compact first;
 * here the fallback clean (spaces, dots, hyphens, uppercase) is used.
 */
export function splitVat(vat: string): [string, string] {
  const countryCode = /^[a-zA-Z]{2}/.test(vat) ? vat.slice(0, 2).toUpperCase() : '';
  if (!vat || vat === '/' || vat === 'na' || vat === 'NA') return [countryCode, ''];
  let number = vat.replace(/[ .-]/g, '').toUpperCase();
  if (countryCode && !SPLIT_VAT_EXCLUDED.has(countryCode) && number.startsWith(countryCode)) {
    number = number.slice(countryCode.length);
  }
  return [countryCode, number];
}

/** _format_vat_number (res_partner.py:1575-1582): stdnum compact approximation. */
function formatVatNumber(vat: string): string {
  return vat.replace(/[ .\-/]/g, '').toUpperCase();
}

/**
 * _run_vat_checks (res_partner.py:1421-1507) with validation=False, as called by
 * _onchange_vat (res_partner.py:1405-1407). Returns the formatted VAT only; the
 * stdnum is_valid check, the company-country cross-border fallback
 * (validation='setnull'), and localization format_vat_* overrides are not ported.
 */
export function formatPartnerVat(
  countryCode: string,
  vat: string,
  groups: PartnerVatGroupCodes,
): string {
  if (!countryCode || !vat || (1 <= vat.length && vat.length <= 2)) return vat;
  const [vatPrefix, vatNumber] = splitVat(vat);
  if (vatPrefix === 'EU' && !groups.eu.has(countryCode)) return vat;

  const mappedPrefix = EU_EXTRA_VAT_CODES_INV[vatPrefix] ?? vatPrefix;
  let prefixedCountry = '';
  let body = vat;
  if (groups.euPrefix.has(mappedPrefix)) {
    if (groups.euPrefix.has(countryCode) && vatPrefix) {
      body = vatNumber;
      prefixedCountry = vatPrefix;
    }
  }
  body = formatVatNumber(body); // formatted for prefixedCountry || countryCode
  const resultPrefix = prefixedCountry === 'GR' ? 'EL' : prefixedCountry;
  const formatted = resultPrefix + body;

  if (!vatPrefix && groups.euPrefix.has(countryCode) && !EU_VAT_UNPREFIXED.has(countryCode)) {
    return formatPartnerVat(countryCode, countryCode + vat, groups);
  }
  return formatted;
}

/** Loads the EU/EU_PREFIX country group codes from the stored country group tables. */
export async function loadPartnerVatGroupCodes(
  prisma: PrismaService,
): Promise<PartnerVatGroupCodes> {
  const empty: PartnerVatGroupCodes = { eu: new Set(), euPrefix: new Set() };
  const client = prisma.client as unknown as Record<string, unknown>;
  const groupDelegate = isRecord(client.countryGroup) ? client.countryGroup : undefined;
  const memberDelegate = isRecord(client.countryGroupMember)
    ? client.countryGroupMember
    : undefined;
  const countryDelegate = isRecord(client.country) ? client.country : undefined;
  if (
    typeof groupDelegate?.findMany !== 'function' ||
    typeof memberDelegate?.findMany !== 'function' ||
    typeof countryDelegate?.findMany !== 'function'
  ) {
    return empty;
  }
  const groups = (await (groupDelegate.findMany as (args: unknown) => Promise<unknown>)({
    where: { code: { in: ['EU', 'EU_PREFIX'] } },
    select: { id: true, code: true },
  })) as ReadonlyArray<{ readonly id: bigint; readonly code: string | null }> | null;
  const euGroup = groups?.find((group) => group.code === 'EU');
  const prefixGroup = groups?.find((group) => group.code === 'EU_PREFIX');
  if (!euGroup && !prefixGroup) return empty;

  const groupIds = [euGroup?.id, prefixGroup?.id].filter((id): id is bigint => id !== undefined);
  const members = (await (memberDelegate.findMany as (args: unknown) => Promise<unknown>)({
    where: { groupId: { in: groupIds } },
    select: { countryId: true, groupId: true },
  })) as ReadonlyArray<{ readonly countryId: bigint; readonly groupId: bigint }> | null;
  const countryIds = [...new Set((members ?? []).map((member) => member.countryId))];
  const countries = (await (countryDelegate.findMany as (args: unknown) => Promise<unknown>)({
    where: { id: { in: countryIds } },
    select: { id: true, code: true },
  })) as ReadonlyArray<{ readonly id: bigint; readonly code: string }> | null;
  const codeById = new Map((countries ?? []).map((country) => [country.id, country.code]));
  const eu = new Set<string>();
  const euPrefix = new Set<string>();
  for (const member of members ?? []) {
    const code = codeById.get(member.countryId);
    if (code === undefined) continue;
    if (member.groupId === euGroup?.id) eu.add(code);
    if (member.groupId === prefixGroup?.id) euPrefix.add(code);
  }
  return { eu, euPrefix };
}
