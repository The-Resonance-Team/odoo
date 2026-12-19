// Pure ports of the res.partner hierarchy view template expressions.
// Source: odoo-old/addons/contacts/views/contact_views.xml :13 and :23.
// The QWeb rendering itself stays out of scope.

/**
 * The `o_hierarchy_node_color_*` number of a hierarchy card
 * (contact_views.xml:13): Odoo's
 * `record.commercial_partner_id.raw_value ? ((raw_value - 1) % 11) + 1 : 0`.
 * The raw value of a many2one is its id, or false when unset
 * (odoo/addons/web/static/src/views/card/card_renderer.js getRawValue
 * :24-43). Ids are positive, so JavaScript's `%` matches the template.
 */
export function hierarchyNodeColor(commercialPartnerId: number | null | undefined): number {
  return commercialPartnerId ? ((commercialPartnerId - 1) % 11) + 1 : 0;
}

/** The icon names of the hierarchy card type marker (contact_views.xml:23). */
export const HIERARCHY_TYPE_ICONS = {
  invoice: 'description',
  delivery: 'local_shipping',
  other: 'deployed_code',
} as const;

export type HierarchyType = keyof typeof HIERARCHY_TYPE_ICONS;

/**
 * The `data-icon` of the hierarchy card type marker (contact_views.xml:23):
 * Odoo's `{'invoice': 'description', 'delivery': 'local_shipping', 'other':
 * 'deployed_code'}[record.type.raw_value]`. The marker is rendered only when
 * the type is not `contact`; `contact` and unknown types map to undefined,
 * like the Odoo object lookup.
 */
export function hierarchyTypeIcon(type: string): string | undefined {
  return (HIERARCHY_TYPE_ICONS as Readonly<Record<string, string | undefined>>)[type];
}
