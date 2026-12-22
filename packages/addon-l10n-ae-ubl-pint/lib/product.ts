// Source: odoo-old/addons/l10n_ae_ubl_pint/models/
//   product_product.py:7-17   _l10n_ae_pint_get_item_type
//   account_move_line.py:52-62 _compute_l10n_ae_item_values
//   account_move_line.py:64-80 _l10n_ae_pint_get_errors
//
// Products and lines are plain values; Odoo False is null where a field is
// unset, except the item type, which Odoo itself returns as False.

import type { AeError } from './errors';

export interface AeProductItemInput {
  readonly isGoodAndService?: boolean | null;
  readonly hsCode?: string | null;
  readonly serviceAccountingCode?: string | null;
  readonly productType?: string | null;
}

/**
 * _l10n_ae_pint_get_item_type (product_product.py:7-17): item type (BTAE-13)
 * is B for both, S for a service and G otherwise; false without an HS or
 * service accounting code (a discount, a down payment, ...), which BTAE-13
 * (0..1) allows.
 */
export function getAeItemType(product: AeProductItemInput): 'B' | 'S' | 'G' | false {
  if (product.isGoodAndService) {
    return 'B';
  }
  if (!(product.hsCode || product.serviceAccountingCode)) {
    return false;
  }
  return product.productType === 'service' ? 'S' : 'G';
}

export interface AeLineItemProduct extends AeProductItemInput {
  readonly goodsServiceType?: string | null;
}

export interface AeLineItemValuesInput {
  readonly product?: AeLineItemProduct | null;
  readonly displayType?: string | null;
  readonly moveCountryCode?: string | null;
  readonly parentState?: string | null;
}

export interface AeLineItemValues {
  readonly itemType: 'B' | 'S' | 'G' | false;
  readonly goodsServiceType: string | null;
  readonly hsCode: string | null;
  readonly serviceAccountingCode: string | null;
}

/**
 * _compute_l10n_ae_item_values (account_move_line.py:52-62): a product line of
 * a draft AE invoice follows its product. Null means no update (another
 * display type, country or state), as the compute leaves stored values alone.
 */
export function getAeLineItemValues(input: AeLineItemValuesInput): AeLineItemValues | null {
  const product = input.product;
  if (
    product &&
    input.displayType === 'product' &&
    input.moveCountryCode === 'AE' &&
    input.parentState === 'draft'
  ) {
    return {
      itemType: getAeItemType(product),
      goodsServiceType: product.goodsServiceType ?? null,
      hsCode: product.hsCode ?? null,
      serviceAccountingCode: product.serviceAccountingCode ?? null,
    };
  }
  return null;
}

export interface AeLineErrorInput {
  readonly displayType?: string | null;
  readonly taxIds?: readonly string[] | null;
  readonly itemType?: 'G' | 'S' | 'B' | false | null;
  readonly hsCode?: string | null;
  readonly serviceAccountingCode?: string | null;
}

/**
 * _l10n_ae_pint_get_errors (account_move_line.py:64-80): a product line needs
 * a tax, goods need an HS code, services a service accounting code, both one
 * of each; without an item type (BTAE-13 is 0..1) nothing is required.
 */
export function getAeLineErrors(line: AeLineErrorInput): AeError[] {
  const errors: AeError[] = [];
  if (line.displayType !== 'product') {
    return errors;
  }
  if (!line.taxIds?.length) {
    errors.push({
      message: 'Please set a tax on the invoice line(s).',
      errorCode: 'l10n_ae_pint_line_tax_missing',
      level: 'danger',
    });
  }
  if ((line.itemType === 'G' || line.itemType === 'B') && !line.hsCode) {
    errors.push({
      message: 'Invoice line(s) for goods should have their HS Code set.',
      errorCode: 'l10n_ae_pint_line_classification_code_missing',
      level: 'danger',
    });
  }
  if ((line.itemType === 'S' || line.itemType === 'B') && !line.serviceAccountingCode) {
    errors.push({
      message: 'Invoice line(s) for services should have their Service Accounting Code set.',
      errorCode: 'l10n_ae_pint_line_service_accounting_code_missing',
      level: 'danger',
    });
  }
  return errors;
}
