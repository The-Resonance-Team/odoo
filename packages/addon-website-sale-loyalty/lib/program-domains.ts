import { andDomains, type Domain } from './domain';

function isLeaf(term: Domain[number]): term is readonly [string, string, unknown] {
  return Array.isArray(term) && typeof term[0] === 'string';
}

/**
 * Replace the `sale_ok` leaf of the program domain with `ecommerce_ok` and
 * restrict the programs to the order's website (or the ones shared by all
 * websites) when the order is linked to a website.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:21-30`
 * (`SaleOrder._get_program_domain`), on top of
 * `sale_loyalty/models/sale_order.py` `_get_program_domain`.
 */
export function getWebsiteProgramDomain(baseDomain: Domain, websiteId: number | null): Domain {
  if (!websiteId) {
    return baseDomain;
  }
  const result = [...baseDomain];
  for (let index = 0; index < result.length; index += 1) {
    const term = result[index];
    if (!isLeaf(term) || term[0] !== 'sale_ok') {
      continue;
    }
    result[index] = ['ecommerce_ok', '=', true];
    return andDomains(result, [['website_id', 'in', [websiteId, false]]]);
  }
  return result;
}

/**
 * Same website restriction for the trigger domain: `program_id.sale_ok`
 * becomes `program_id.ecommerce_ok` and the program's website is restricted.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:32-44`
 * (`SaleOrder._get_trigger_domain`), on top of
 * `sale_loyalty/models/sale_order.py` `_get_trigger_domain`.
 */
export function getWebsiteTriggerDomain(baseDomain: Domain, websiteId: number | null): Domain {
  if (!websiteId) {
    return baseDomain;
  }
  const result = [...baseDomain];
  for (let index = 0; index < result.length; index += 1) {
    const term = result[index];
    if (!isLeaf(term) || term[0] !== 'program_id.sale_ok') {
      continue;
    }
    result[index] = ['program_id.ecommerce_ok', '=', true];
    return andDomains(result, [['program_id.website_id', 'in', [websiteId, false]]]);
  }
  return result;
}

/**
 * The website's salesperson timezone wins over the order's own program
 * timezone; an unset website, salesperson or timezone falls back.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:46-48`
 * (`SaleOrder._get_program_timezone`).
 */
export function getProgramTimezone(
  websiteSalespersonTimezone: string | null | undefined,
  fallbackTimezone: string,
): string {
  return websiteSalespersonTimezone || fallbackTimezone;
}

/**
 * Nominative programs (points-based cards, eWallets) stay available to the
 * base implementation on the backend, but on a website they are hidden from
 * the public user.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:230-235`
 * (`SaleOrder._allow_nominative_programs`).
 */
export function areNominativeProgramsAllowed(input: {
  hasWebsite: boolean;
  isPublicUser: boolean;
  baseAllowed: boolean;
}): boolean {
  if (!input.hasWebsite) {
    return input.baseAllowed;
  }
  return !input.isPublicUser && input.baseAllowed;
}
