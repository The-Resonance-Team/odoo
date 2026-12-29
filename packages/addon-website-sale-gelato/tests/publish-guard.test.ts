import { describe, expect, test } from 'bun:test';

import {
  canPublishGelatoTemplate,
  canRemoveGelatoPrintImage,
  gelatoTemplateEcommerceDescription,
  PRINT_IMAGES_REQUIRED_MESSAGE,
  publishGelatoTemplateError,
  removeGelatoPrintImageError,
  UNPUBLISH_BEFORE_REMOVING_PRINT_IMAGES_MESSAGE,
} from '../index';

describe('website_sale_gelato publish guard (product_template.py)', () => {
  test('non-gelato templates are not constrained', () => {
    expect(
      canPublishGelatoTemplate({
        gelatoTemplateRef: false,
        isPublished: true,
        gelatoMissingImages: true,
      }),
    ).toBe(true);
    expect(
      publishGelatoTemplateError({
        gelatoTemplateRef: null,
        isPublished: true,
        gelatoMissingImages: true,
      }),
    ).toBeNull();
  });

  test('published gelato template with missing images is rejected', () => {
    const template = { gelatoTemplateRef: 'tpl-1', isPublished: true, gelatoMissingImages: true };
    expect(canPublishGelatoTemplate(template)).toBe(false);
    expect(publishGelatoTemplateError(template)).toBe(PRINT_IMAGES_REQUIRED_MESSAGE);
  });

  test('unpublished gelato template with missing images is allowed', () => {
    expect(
      canPublishGelatoTemplate({
        gelatoTemplateRef: 'tpl-1',
        isPublished: false,
        gelatoMissingImages: true,
      }),
    ).toBe(true);
  });

  test('published gelato template with all images is allowed', () => {
    expect(
      canPublishGelatoTemplate({
        gelatoTemplateRef: 'tpl-1',
        isPublished: true,
        gelatoMissingImages: false,
      }),
    ).toBe(true);
  });

  test('maps Gelato template description to ecommerce description', () => {
    expect(gelatoTemplateEcommerceDescription({ description: 'A nice mug' })).toBe('A nice mug');
  });
});

describe('website_sale_gelato print image removal guard (product_document.py)', () => {
  test('non-gelato document is not constrained', () => {
    expect(
      canRemoveGelatoPrintImage(
        { isGelato: false, resModel: 'product.template', hasRaw: false },
        { isPublished: true },
      ),
    ).toBe(true);
  });

  test('gelato document on non-template model is not constrained', () => {
    expect(
      canRemoveGelatoPrintImage(
        { isGelato: true, resModel: 'product.product', hasRaw: false },
        { isPublished: true },
      ),
    ).toBe(true);
  });

  test('rejects removing a print image while template is published', () => {
    const image = { isGelato: true, resModel: 'product.template', hasRaw: false };
    const template = { isPublished: true };
    expect(canRemoveGelatoPrintImage(image, template)).toBe(false);
    expect(removeGelatoPrintImageError(image, template)).toBe(
      UNPUBLISH_BEFORE_REMOVING_PRINT_IMAGES_MESSAGE,
    );
  });

  test('allows removal when template is unpublished', () => {
    expect(
      canRemoveGelatoPrintImage(
        { isGelato: true, resModel: 'product.template', hasRaw: false },
        { isPublished: false },
      ),
    ).toBe(true);
  });

  test('allows keeping/replacing content while published', () => {
    expect(
      canRemoveGelatoPrintImage(
        { isGelato: true, resModel: 'product.template', hasRaw: true },
        { isPublished: true },
      ),
    ).toBe(true);
  });
});
