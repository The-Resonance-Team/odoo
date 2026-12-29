// Pure pos_self_order.custom_link decisions: style/sequence defaults and link_html.
// Sources: odoo-old/addons/pos_self_order/models/pos_self_order_custom_link.py:23-53.
// Both storage and translation stay with the caller.

import { CUSTOM_LINK_STYLES } from './selections';
import type { CustomLinkStyle } from './selections';

export { CUSTOM_LINK_STYLES };
export type { CustomLinkStyle };

/** Python markupsafe.escape on a plain string. */
export function escapeMarkup(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/'/g, '&#39;')
    .replace(/"/g, '&#34;');
}

/** `_compute_link_html` (:49-53). */
export function computeCustomLinkHtml(
  name: string | false | null | undefined,
  style: CustomLinkStyle,
): string | null {
  if (!name) return null;
  return `<a class="btn btn-${style} w-100">${escapeMarkup(name)}</a>`;
}

export function isValidCustomLinkStyle(style: string): style is CustomLinkStyle {
  return (CUSTOM_LINK_STYLES as readonly string[]).includes(style);
}
