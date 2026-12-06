// Pure port of Odoo 20 partner display-name behavior.
// Source: odoo-old/odoo/addons/base/models/res_partner.py.
// Plain values only: no ORM, recordsets, translations or database.

// The partner types whose label is displayed when an address has no name
// (_complete_name_displayed_types, res_partner.py:283).
const DISPLAYED_TYPES = new Set(['invoice', 'delivery', 'other']);

// English labels of the res.partner.type selection (res_partner.py:348-354);
// a caller with a translated environment passes its own map.
const DEFAULT_TYPE_DESCRIPTIONS: Readonly<Record<string, string>> = {
  contact: 'Contact',
  invoice: 'Invoice',
  delivery: 'Delivery',
  other: 'Other',
};

export interface PartnerNameValues {
  readonly name?: string | null;
  readonly type?: string | null;
  readonly isCompany?: boolean | null;
  readonly parentId?: bigint | null;
  readonly parentName?: string | null;
  readonly commercialCompanyName?: string | null;
}

export interface CompleteNameOptions {
  // context key partner_display_name_hide_company (res_partner.py:483).
  readonly hideCompany?: boolean;
  readonly typeDescriptions?: Readonly<Record<string, string>>;
}

// _get_complete_name (res_partner.py:473-485), the stored complete_name.
export function getPartnerCompleteName(
  partner: PartnerNameValues,
  options: CompleteNameOptions = {},
): string {
  const descriptions = options.typeDescriptions ?? DEFAULT_TYPE_DESCRIPTIONS;
  const type = partner.type ?? '';
  let name = partner.name ?? '';
  if (partner.parentId != null) {
    if (!name && DISPLAYED_TYPES.has(type)) {
      name = descriptions[type] ?? '';
    }
    if (!partner.isCompany && !options.hideCompany) {
      const company = partner.commercialCompanyName || partner.parentName || '';
      name = company + ', ' + name;
    }
  }
  return name.trim();
}

export interface PartnerDisplayNameValues extends PartnerNameValues {
  readonly id: bigint;
  readonly email?: string | null;
  // Already-computed _display_address() output.
  readonly address?: string | null;
  // partner.vat or the preferred legal-entity identifier value, already resolved.
  readonly identifier?: string | null;
}

export interface PartnerDisplayNameOptions extends CompleteNameOptions {
  // Context key formatted_display_name (res_partner.py:1172).
  readonly formattedDisplayName?: boolean;
  readonly showEmail?: boolean;
  readonly showDbId?: boolean;
  readonly showAddress?: boolean;
  readonly showIdentifier?: boolean;
}

// _compute_display_name (res_partner.py:1164-1201).
export function computePartnerDisplayName(
  partner: PartnerDisplayNameValues,
  options: PartnerDisplayNameOptions = {},
): string {
  const descriptions = options.typeDescriptions ?? DEFAULT_TYPE_DESCRIPTIONS;
  let name: string;
  if (options.formattedDisplayName) {
    name = partner.name ?? '';
    if (partner.parentId != null) {
      const label = partner.name || descriptions[partner.type ?? ''] || '';
      name = (partner.parentName ?? '') + ' \t --' + label + '--';
    }
    if (options.showEmail && partner.email) {
      name = name + ' \t --' + partner.email + '--';
    } else if (options.showDbId) {
      name = name + ' \t --' + partner.id + '--';
    }
  } else {
    name = getPartnerCompleteName(partner, options);
    if (options.showDbId) {
      name = name + ' (' + partner.id + ')';
    }
    if (options.showEmail && partner.email) {
      name = name + ' <' + partner.email + '>';
    }
    if (options.showAddress) {
      name = name + '\n' + (partner.address ?? '');
    }
    if (options.showIdentifier && partner.identifier) {
      name = options.showAddress
        ? name + ' \n ' + partner.identifier
        : name + ' - ' + partner.identifier;
    }
  }
  // Remove extra empty lines, then strip (res_partner.py:1199-1201).
  return name.replace(/\s+\n/g, '\n').trim();
}

export interface PartnerCategoryNode {
  readonly name?: string | null;
  readonly parent?: PartnerCategoryNode | null;
}

// ResPartnerCategory._compute_display_name (res_partner.py:248-259):
// the category and its ancestors, joined root first with ' / '.
export function computePartnerCategoryDisplayName(category: PartnerCategoryNode): string {
  const names: string[] = [];
  const seen = new Set<PartnerCategoryNode>();
  let current: PartnerCategoryNode | null | undefined = category;
  while (current) {
    if (seen.has(current)) {
      throw new Error('recursive Partner category hierarchy');
    }
    seen.add(current);
    names.push(current.name ?? '');
    current = current.parent;
  }
  return names.reverse().join(' / ');
}
