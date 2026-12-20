// Pure request-parameter handling of the Odoo 20 website_google_map
// controller. Source: odoo-old/addons/website_google_map/controllers/main.py.

import { parsePythonInt } from './python-values';

// A domain leaf as Odoo writes it: [field, operator, value]. The always-true
// leaf uses the field 0 (main.py:28).
export type GoogleMapDomainLeaf = readonly [
  field: string | number,
  operator: string,
  value: unknown,
];

export type GoogleMapDomain = readonly GoogleMapDomainLeaf[];

export interface PartnerMapDomainParams {
  readonly partnerIds?: string | null;
  readonly dom?: string | null;
}

// _get_gmap_domains (main.py:27-28): the extension hook's default domain.
export function getGmapDomains(): GoogleMapDomain {
  return [[0, '=', 1]];
}

// main.py:35-41: partner_ids wins over dom, and each is only consulted when
// truthy. The dom value is never parsed; it only selects the hook.
export function buildPartnerMapDomain(params: PartnerMapDomainParams): GoogleMapDomain {
  const domain: GoogleMapDomainLeaf[] = [];
  if (params.partnerIds) {
    domain.push(['id', 'in', parsePartnerIds(params.partnerIds)], ['is_company', '=', true]);
  } else if (params.dom) {
    domain.push(...getGmapDomains());
  }
  if (domain.length > 0) {
    // main.py:45-46: [] is not allowed, so only a built domain is filtered.
    domain.push(['website_published', '=', true]);
  }
  return domain;
}

// main.py:36-38: comma-separated ids; every part that int() accepts is kept,
// invalid parts are suppressed, and order and duplicates are preserved.
export function parsePartnerIds(raw: string | null | undefined): number[] {
  if (!raw) return [];
  const ids: number[] = [];
  for (const part of raw.split(',')) {
    try {
      ids.push(parsePythonInt(part));
    } catch {
      // contextlib.suppress(ValueError)
    }
  }
  return ids;
}

// main.py:43: post.get('limit') and int(post['limit']) or 80. An absent,
// empty or zero limit falls back to 80; an invalid one raises like Odoo's
// ValueError (the HTTP layer turns it into a 500).
export function resolvePartnerLimit(raw: string | null | undefined): number {
  return (raw && parsePythonInt(raw)) || 80;
}
