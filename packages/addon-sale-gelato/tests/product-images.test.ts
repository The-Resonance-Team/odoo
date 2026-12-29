import { describe, expect, test } from 'bun:test';

import {
  buildGelatoSyncNotification,
  buildGelatoVariantImagesNotification,
  computeGelatoMissingImages,
  normalizeGelatoPrintArea,
  planGelatoPrintImageNames,
  planVariantGelatoImages,
} from '../index';

import type { GelatoTemplateImagesInfo } from '../index';

// Odoo source: odoo-old/addons/sale_gelato/models/{product_template,product_product}.py
// and tests/test_product_template.py.

describe('computeGelatoMissingImages', () => {
  test('any print image without a file (product_template.py:44-49)', () => {
    expect(computeGelatoMissingImages([])).toBe(false);
    expect(computeGelatoMissingImages([{ raw: true }, { raw: true }])).toBe(false);
    expect(computeGelatoMissingImages([{ raw: true }, { raw: false }])).toBe(true);
  });
});

describe('normalizeGelatoPrintArea', () => {
  test('lowercase, with front and 1 renamed to default (product_template.py:180-189)', () => {
    expect(normalizeGelatoPrintArea('Front')).toBe('default');
    expect(normalizeGelatoPrintArea('1')).toBe('default');
    expect(normalizeGelatoPrintArea('Back')).toBe('back');
    expect(normalizeGelatoPrintArea('default')).toBe('default');
  });
});

describe('planGelatoPrintImageNames', () => {
  const info = (printAreas: string[]): GelatoTemplateImagesInfo => ({
    variants: [{ imagePlaceholders: printAreas.map((printArea) => ({ printArea })) }],
  });

  test('front is saved as default (test_creating_print_images_saves_front_as_default)', () => {
    expect(planGelatoPrintImageNames(info(['front', 'back']), [])).toEqual(['default', 'back']);
  });

  test('an existing document with the placement in its name is not recreated', () => {
    expect(planGelatoPrintImageNames(info(['front', 'back']), [{ name: 'Default image' }])).toEqual(
      ['back'],
    );
  });

  test('the ilike search runs on the renamed placement', () => {
    expect(planGelatoPrintImageNames(info(['front']), [{ name: 'Front' }])).toEqual(['default']);
  });

  test('duplicate placements create one document', () => {
    expect(planGelatoPrintImageNames(info(['front', 'front', 'back']), [])).toEqual([
      'default',
      'back',
    ]);
  });

  test('no variants raises like variants[0]', () => {
    expect(() => planGelatoPrintImageNames({ variants: [] }, [])).toThrow('variants');
  });
});

describe('planVariantGelatoImages', () => {
  test('the missing placements and their create commands (product_product.py:21-49)', () => {
    expect(
      planVariantGelatoImages({
        variantId: 7,
        templateImageNames: ['front', 'back'],
        variantImageNames: ['front'],
      }),
    ).toEqual({
      existingPlacements: ['front'],
      missingPlacements: ['back'],
      commands: [{ name: 'back', resId: 7, resModel: 'product.product', isGelato: true }],
    });
  });
});

describe('Gelato notifications', () => {
  test('the template sync success and danger actions (product_template.py:67-94)', () => {
    expect(buildGelatoSyncNotification(null)).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'success',
        title: 'Successfully synchronized with Gelato',
        message: 'Missing product variants and images have been successfully created.',
        sticky: false,
        next: { type: 'ir.actions.client', tag: 'soft_reload' },
      },
    });
    expect(buildGelatoSyncNotification('Invalid API key')).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'danger',
        title: 'Could not synchronize with Gelato',
        message: 'Invalid API key',
        sticky: true,
      },
    });
  });

  test('the variant images action (product_product.py:42-50)', () => {
    expect(buildGelatoVariantImagesNotification()).toEqual({
      type: 'ir.actions.client',
      tag: 'display_notification',
      params: {
        type: 'success',
        title: 'Successfully updated print images.',
        message: 'Missing images have been successfully created.',
        sticky: false,
        next: { type: 'ir.actions.client', tag: 'soft_reload' },
      },
    });
  });
});
