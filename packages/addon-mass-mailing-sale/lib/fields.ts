// Selection maps, defaults and field lists of Odoo 20 mass_mailing_sale.
// Source: odoo-old/addons/mass_mailing_sale (pinned commit 67611077d3ee):
//   models/utm.py:6-9 (ab_testing_winner_selection selection_add)
//   models/sale_order.py:6-8 (_mailing_enabled, _mailing_get_default_domain)

/** `sale.order._mailing_enabled` (sale_order.py:7). */
export const SALE_ORDER_MAILING_ENABLED = true;

/** `sale.order._mailing_get_default_domain` (sale_order.py:8-9). */
export const SALE_ORDER_MAILING_DEFAULT_DOMAIN = [['state', '!=', 'cancel']] as const;

/** The added `utm.campaign.ab_testing_winner_selection` values (utm.py:7-8). */
export const MASS_MAILING_SALE_AB_TESTING_WINNER_SELECTION_ADD: readonly [string, string][] = [
  ['sale_quotation_count', 'Quotations'],
  ['sale_invoiced_amount', 'Revenues'],
];

/** Base mass_mailing values (mass_mailing port) plus the sale additions. */
export const AB_TESTING_WINNER_SELECTION: readonly [string, string][] = [
  ['manual', 'Manual'],
  ['opened_ratio', 'Highest Open Rate'],
  ['clicks_ratio', 'Highest Click Rate'],
  ['replied_ratio', 'Highest Reply Rate'],
  ['sale_quotation_count', 'Quotations'],
  ['sale_invoiced_amount', 'Revenues'],
];

export const MASS_MAILING_SALE_AB_TESTING_WINNER_SELECTION = AB_TESTING_WINNER_SELECTION;
export const SALE_AB_TESTING_WINNER_SELECTION = AB_TESTING_WINNER_SELECTION;
export const AB_TESTING_WINNER_SELECTION_ADD = MASS_MAILING_SALE_AB_TESTING_WINNER_SELECTION_ADD;

/** Odoo's `dict(selection).get(value)`: the label or false when unknown. */
export function selectionLabel(
  selection: readonly (readonly [string, string])[],
  value: string | false | null | undefined,
): string | false {
  const entry = selection.find(([key]) => key === value);
  return entry ? entry[1] : false;
}

/** Field list of the product snapshot snippet (product_snapshot_snippet_info.js:4). */
export const PRODUCT_SNAPSHOT_FIELDS: readonly string[] = [
  'id',
  'display_name',
  'name',
  'description_sale',
  'list_price',
  'currency_id',
];

/** `getSnippetName` (product_snapshot_snippet_info.js:9-18). */
export function getSnippetName(key: string): string | undefined {
  switch (key) {
    case 'columns':
      return 'mass_mailing_sale.s_product_snapshot_columns_fragment';
    case 'card':
      return 'mass_mailing_sale.s_product_snapshot_card_fragment';
    case 'aside':
      return 'mass_mailing_sale.s_product_snapshot_aside_fragment';
    default:
      return undefined;
  }
}

/** `modelDisplayName` (product_snapshot_snippet_info.js:6-8). */
export function productSnapshotModelDisplayName(): string {
  return 'Product';
}
