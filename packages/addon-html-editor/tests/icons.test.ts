import { describe, expect, test } from 'bun:test';

import { buildIconIndex, normalizeIconText, removeAccents, searchIcons } from '../index';

// Ported from odoo-old/addons/html_editor/tests/test_icons.py
// (commit 67611077d3ee), with a small fake icon catalogue.

const ICONS = {
  shopping_cart: { tags: 'shop commerce buy' },
  star: { tags: 'favorite rating' },
  bluetooth: { tags: 'wireless device' },
};
const INDEX = buildIconIndex(ICONS);

describe('icon text normalization', () => {
  test('removes accents', () => {
    expect(removeAccents('éàü')).toBe('eau');
    expect(normalizeIconText('Étoile')).toBe('etoile');
  });

  test('is case insensitive', () => {
    expect(normalizeIconText('SHOPPING Cart')).toBe('shopping cart');
  });
});

describe('searchIcons', () => {
  test('an empty needle matches every icon', () => {
    expect(searchIcons(INDEX)).toEqual(['shopping_cart', 'star', 'bluetooth']);
  });

  test('a needle matches the name and the tags', () => {
    expect(searchIcons(INDEX, 'shopping cart')).toContain('shopping_cart');
    expect(searchIcons(INDEX, 'commerce')).toEqual(['shopping_cart']);
  });

  test('a single unmatched word discards the icon', () => {
    expect(searchIcons(INDEX, 'shopping zzzz')).toEqual([]);
  });

  test('case and accent insensitive', () => {
    const expected = searchIcons(INDEX, 'shopping cart');
    expect(searchIcons(INDEX, 'SHOPPING Cart')).toEqual(expected);
    expect(searchIcons(INDEX, 'shöpping cârt')).toEqual(expected);
  });

  test('translated tags are searched on top of the English ones', () => {
    const translations = {
      shopping_cart: 'chariot de marché',
      star: 'étoile',
    };
    expect(searchIcons(INDEX, 'marche', translations)).toEqual(['shopping_cart']);
    expect(searchIcons(INDEX, 'shopping cart', translations)).toContain('shopping_cart');
    expect(searchIcons(INDEX, 'eto', translations)).toEqual(['star', 'bluetooth']);
  });
});
