/**
 * Pure port of the HSN helpers of l10n_in_pos/models/hsn.py
 * (pos.order.line and pos.session) and models/product.py.
 *
 * The ORM searches and writes are not ported: each function returns the
 * domain Odoo would search with, or the value its compute would assign.
 */
import type { Domain } from './domain';

/**
 * `pos.order.line._compute_l10n_in_hsn_code`
 * (l10n_in_pos/models/pos_order_line.py:13-18): only lines of an Indian
 * company (fiscal country) get the product's HSN; every other line is False,
 * and an Indian line without a product keeps Odoo's default False.
 *
 * `null` is Odoo's `False` for a Char field.
 */
export function hsnCodeForLine(
  fiscalCountryCode: string | null,
  productHsnCode: string | null,
): string | null {
  if (fiscalCountryCode !== 'IN') {
    return null;
  }
  return productHsnCode;
}

/**
 * `pos.session.set_missing_hsn_codes_in_pos_orders` base domain
 * (l10n_in_pos/models/pos_session.py:10-16): unposted order lines of the
 * session, with taxes, without HSN, when the company does not disable B2C HSN
 * reporting.
 */
export function missingHsnBaseDomain(sessionId: number): Domain {
  return [
    ['order_id.session_id', '=', sessionId],
    ['order_id.account_move', '=', false],
    ['l10n_in_hsn_code', '=', false],
    ['tax_ids', '!=', false],
    ['company_id.l10n_in_disable_b2c_hsn_reporting', '=', false],
  ];
}

/** The two searches of `set_missing_hsn_codes_in_pos_orders` (pos_session.py:18-28). */
export interface MissingHsnDomains {
  /** Product already has an HSN: Odoo copies it to the line (pos_session.py:18-23). */
  readonly withProductHsn: Domain;
  /** Product itself is missing an HSN: Odoo returns these lines (pos_session.py:25-28). */
  readonly missingProductHsn: Domain;
}

/** The two searches of pos_session.py:18-28, built on the base domain. */
export function missingHsnDomains(sessionId: number): MissingHsnDomains {
  const base = missingHsnBaseDomain(sessionId);
  return {
    withProductHsn: [...base, ['product_id.l10n_in_hsn_code', '!=', false]],
    missingProductHsn: [...base, ['product_id.l10n_in_hsn_code', '=', false]],
  };
}

/** The xmlid of the HSN action (l10n_in_pos/models/product.py:44). */
export const MISSING_HSN_PRODUCT_ACTION_XMLID = 'l10n_in_pos.action_missing_hsn_product';

/**
 * The read-group domain of `_search_l10n_in_hsn_missing_in_pos`
 * (l10n_in_pos/models/product.py:19-29): open-session POS lines without a
 * posting move whose product template has no HSN but has taxes.
 */
export function missingHsnProductLineDomain(): Domain {
  return [
    ['order_id.session_id.state', '!=', 'closed'],
    ['order_id.account_move', '=', false],
    ['product_id.product_tmpl_id.l10n_in_hsn_code', '=', false],
    ['product_id.product_tmpl_id.taxes_id', '!=', false],
  ];
}

/**
 * The final domain of `_search_l10n_in_hsn_missing_in_pos`
 * (l10n_in_pos/models/product.py:15-34): the grouped product ids, included
 * when the search is positive.
 *
 * Returns `null` for an operator other than `=`/`!=`, where Odoo returns
 * `NotImplemented` (the ORM then treats the search as unsupported).
 */
export function missingHsnProductSearchDomain(input: {
  readonly operator: string;
  readonly value: boolean;
  readonly productIds: readonly number[];
}): Domain | null {
  if (input.operator !== '=' && input.operator !== '!=') {
    return null;
  }
  const positive =
    (input.operator === '=' && input.value) || (input.operator === '!=' && !input.value);
  return [['id', positive ? 'in' : 'not in', input.productIds]];
}

/** The domain of the missing-HSN window action (l10n_in_pos/models/product.py:52-54). */
export function missingHsnProductActionDomain(): Domain {
  return [['l10n_in_hsn_missing_in_pos', '=', true]];
}
