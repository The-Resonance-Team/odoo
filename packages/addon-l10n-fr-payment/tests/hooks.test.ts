import { describe, expect, test } from 'bun:test';

import {
  postInitBranding,
  selectWorldlineProviders,
  uninstallBranding,
  DEFAULT_WORLDLINE_ICON_PATH,
  type ImageFileReader,
  type PaymentProviderRef,
} from '@odoo/addon-l10n-fr-payment';

// Source: odoo-old/addons/l10n_fr_payment/__init__.py:6-21 (Odoo 20 @
// 67611077d3ee).

const PNG = new Uint8Array([137, 80, 78, 71]);

function provider(id: number, countryCode: string | null): PaymentProviderRef {
  return { id, code: 'worldline', company: { id: id * 10, countryCode } };
}

const readPng: ImageFileReader = () => PNG;

describe('provider selection (__init__.py:7-10, :16-19)', () => {
  const searched = provider(1, 'FR');
  const fallback = provider(2, 'BE');

  test('a non-empty search wins', () => {
    expect(selectWorldlineProviders([searched], [fallback])).toEqual([searched]);
  });

  test('an empty search falls back to the xmlid provider', () => {
    expect(selectWorldlineProviders([], [fallback])).toEqual([fallback]);
  });

  test('nothing at all selects nothing', () => {
    expect(selectWorldlineProviders([], [])).toEqual([]);
  });
});

describe('post_init_hook (__init__.py:6-12)', () => {
  test('the selected providers get the France/default branding', () => {
    const writes = postInitBranding([], [provider(1, 'FR'), provider(2, 'BE')], readPng);
    expect(writes).toHaveLength(2);
    expect(writes[0].providerIds).toEqual([1]);
    expect(writes[0].values.name).toBe('CAWL (Worldline)');
    expect(writes[1].providerIds).toEqual([2]);
    expect(writes[1].values.name).toBe('Worldline');
  });

  test('no provider writes nothing', () => {
    expect(postInitBranding([], [], readPng)).toEqual([]);
  });
});

describe('uninstall_hook (__init__.py:15-21)', () => {
  test('every selected provider gets the default branding in one write', () => {
    const loaded: string[] = [];
    const writes = uninstallBranding([provider(1, 'FR'), provider(2, 'BE')], [], (imagePath) => {
      loaded.push(imagePath);
      return PNG;
    });
    expect(writes).toHaveLength(1);
    expect(writes[0].providerIds).toEqual([1, 2]);
    expect(writes[0].values.name).toBe('Worldline');
    expect(writes[0].values.image128).toBe(PNG);
    expect(loaded).toEqual([DEFAULT_WORLDLINE_ICON_PATH]);
  });

  test('no provider writes nothing', () => {
    expect(uninstallBranding([], [], readPng)).toEqual([]);
  });
});
