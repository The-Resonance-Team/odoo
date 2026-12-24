// Pure port of the product snapshot builder option and QWeb fragment href in
// Odoo 20 website_sale_mass_mailing.
// Source: odoo-old/addons/website_sale_mass_mailing/static/src/builder/options/
//   product_snapshot_snippet_info.js:1-3
//   product_snapshot_fragments.xml:1-22
// The registry, inherited QWeb templates and record rendering stay with the
// caller.

/** `productSnapshotSnippetInfo.fields` in mass_mailing_sale (the inherited list). */
export const BASE_PRODUCT_SNAPSHOT_SNIPPET_FIELDS: readonly string[] = [
  'id',
  'display_name',
  'name',
  'description_sale',
  'list_price',
  'currency_id',
];

/**
 * `productSnapshotSnippetInfo.fields.push("website_absolute_url")` (:3).
 * Odoo mutates the imported fields array; the port returns a new array.
 */
export function withWebsiteAbsoluteUrlField(fields: readonly string[]): string[] {
  return [...fields, 'website_absolute_url'];
}

/** The resulting snippet info field list in Odoo 20. */
export const PRODUCT_SNAPSHOT_SNIPPET_INFO_FIELDS: readonly string[] = withWebsiteAbsoluteUrlField(
  BASE_PRODUCT_SNAPSHOT_SNIPPET_FIELDS,
);

/** A record rendered by the product snapshot fragments. */
export interface ProductSnapshotRecord {
  readonly website_absolute_url?: string | null;
}

/**
 * QWeb `{{record.website_absolute_url or "#"}}` shared by the columns (:5),
 * card (:12) and aside (:19) fragments: falls back to "#" when empty.
 */
export function productSnapshotHref(record: ProductSnapshotRecord): string {
  return record.website_absolute_url || '#';
}
