import { describe, expect, test } from 'bun:test';

import { pkTaxProduct, type PkProductLike } from '../index';

const product = (
  model: PkProductLike['model'],
  fields: string[],
  variant: PkProductLike | null = null,
): PkProductLike => ({ model, fields: new Set(fields), variant });

describe('tax computation product values (l10n_pk account_tax.py:12-21)', () => {
  test('swaps a template for its variant when a referenced field is variant-only', () => {
    const variant = product('product.product', ['lst_price', 'name']);
    const template = product('product.template', ['name'], variant);
    // 'lst_price' is absent from the template's fields.
    expect(pkTaxProduct(new Set(['lst_price']), template)).toBe(variant);
  });

  test('keeps the template when every referenced field exists on it', () => {
    const variant = product('product.product', ['lst_price']);
    const template = product('product.template', ['lst_price'], variant);
    expect(pkTaxProduct(new Set(['lst_price']), template)).toBe(template);
  });

  test('keeps the template when there is no variant to fall back to', () => {
    // Odoo: product = product.product_variant_id or product.
    const template = product('product.template', ['name'], null);
    expect(pkTaxProduct(new Set(['lst_price']), template)).toBe(template);
  });

  test('passes a product.product or an empty product through', () => {
    const variant = product('product.product', ['lst_price']);
    expect(pkTaxProduct(new Set(['lst_price']), variant)).toBe(variant);
    expect(pkTaxProduct(new Set(['lst_price']), null)).toBeNull();
  });
});
