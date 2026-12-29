import { describe, expect, test } from 'bun:test';

import {
  planEditConfiguration,
  planProductTemplateUpdate,
  shouldShowConfigurationButton,
} from '../index';

import type { ProductTemplateUpdateInput } from '../index';

// Odoo source:
// odoo-old/addons/purchase_product_matrix/static/src/js/purchase_product_field.js:18-61.

const base: ProductTemplateUpdateInput = {
  isInEdition: true,
  currentProductId: null,
  fieldProductId: 5,
  lineProductId: null,
  singleVariant: null,
};

describe('planProductTemplateUpdate (:18-55)', () => {
  test('not in edition or an empty field does nothing', () => {
    expect(planProductTemplateUpdate({ ...base, isInEdition: false })).toEqual({ type: 'none' });
    expect(planProductTemplateUpdate({ ...base, fieldProductId: null })).toEqual({ type: 'none' });
  });

  test('an unchanged field never calls the server', () => {
    expect(planProductTemplateUpdate({ ...base, currentProductId: 5, fieldProductId: 5 })).toEqual({
      type: 'none',
    });
  });

  test('a single variant updates a different line product', () => {
    expect(
      planProductTemplateUpdate({
        ...base,
        lineProductId: 3,
        singleVariant: { productId: 9, productName: 'Matrix (Red)' },
      }),
    ).toEqual({ type: 'updateProduct', productId: 9, productName: 'Matrix (Red)' });
  });

  test('a single variant already on the line does nothing', () => {
    expect(
      planProductTemplateUpdate({
        ...base,
        lineProductId: 9,
        singleVariant: { productId: 9, productName: 'Matrix (Red)' },
      }),
    ).toEqual({ type: 'none' });
  });

  test('no single variant opens the matrix non-editable', () => {
    expect(planProductTemplateUpdate(base)).toEqual({ type: 'openMatrix', editable: false });
    expect(
      planProductTemplateUpdate({
        ...base,
        singleVariant: { productId: null, productName: '' },
      }),
    ).toEqual({ type: 'openMatrix', editable: false });
  });

  test('the changed field value is the one compared, not the current value', () => {
    expect(
      planProductTemplateUpdate({
        ...base,
        currentProductId: 1,
        fieldProductId: 2,
        singleVariant: { productId: null, productName: '' },
      }),
    ).toEqual({ type: 'openMatrix', editable: false });
  });
});

describe('planEditConfiguration (:57-61)', () => {
  test('opens the editable matrix only for a configurable template', () => {
    expect(planEditConfiguration(true)).toEqual({ type: 'openMatrix', editable: true });
    expect(planEditConfiguration(false)).toEqual({ type: 'none' });
  });
});

describe('shouldShowConfigurationButton (xml template)', () => {
  test('needs a writable field and a configurable template', () => {
    expect(shouldShowConfigurationButton(false, true)).toBe(true);
    expect(shouldShowConfigurationButton(true, true)).toBe(false);
    expect(shouldShowConfigurationButton(false, false)).toBe(false);
  });
});
