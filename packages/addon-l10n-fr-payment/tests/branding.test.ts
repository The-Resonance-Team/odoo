import { describe, expect, test } from 'bun:test';

import {
  applyWorldlineBranding,
  brandingForCreatedProviders,
  defaultWorldlineBranding,
  DEFAULT_WORLDLINE_ICON_PATH,
  DEFAULT_WORLDLINE_NAME,
  frWorldlineBranding,
  FR_WORLDLINE_ICON_PATH,
  FR_WORLDLINE_NAME,
  isWorldlineProvider,
  loadImageBinary,
  WORLDLINE_PROVIDER_CODE,
  WORLDLINE_PROVIDER_XMLID,
  type ImageFileReader,
  type PaymentProviderRef,
} from '@odoo/addon-l10n-fr-payment';

// Source: odoo-old/addons/l10n_fr_payment/models/payment_provider.py (Odoo 20 @
// 67611077d3ee).

const PNG = new Uint8Array([137, 80, 78, 71]);

function provider(
  id: number,
  countryCode: string | null,
  code = WORLDLINE_PROVIDER_CODE,
): PaymentProviderRef {
  return { id, code, company: { id: id * 10, countryCode } };
}

function reader(files: Record<string, Uint8Array>): ImageFileReader {
  return (imagePath) => files[imagePath] ?? null;
}

describe('branding constants (payment_provider.py:34-42)', () => {
  test('the Worldline identity', () => {
    expect(WORLDLINE_PROVIDER_CODE).toBe('worldline');
    expect(WORLDLINE_PROVIDER_XMLID).toBe('payment.payment_provider_worldline');
    expect(DEFAULT_WORLDLINE_NAME).toBe('Worldline');
    expect(FR_WORLDLINE_NAME).toBe('CAWL (Worldline)');
    expect(DEFAULT_WORLDLINE_ICON_PATH).toBe('payment_worldline/static/description/icon.png');
    expect(FR_WORLDLINE_ICON_PATH).toBe('l10n_fr_payment/static/description/worldline_cawl.png');
  });
});

describe('_load_image_binary (payment_provider.py:17-23)', () => {
  test('a png path is read', () => {
    expect(loadImageBinary('icon.png', reader({ 'icon.png': PNG }))).toBe(PNG);
  });

  test('the extension filter is case-insensitive and the path is unchanged', () => {
    let seen = '';
    const bytes = loadImageBinary('ICON.PNG', (imagePath) => {
      seen = imagePath;
      return PNG;
    });
    expect(bytes).toBe(PNG);
    expect(seen).toBe('ICON.PNG');
  });

  test('a non-png is rejected before opening (file_path ValueError)', () => {
    let calls = 0;
    const bytes = loadImageBinary('icon.jpg', () => {
      calls += 1;
      return PNG;
    });
    expect(bytes).toBeNull();
    expect(calls).toBe(0);
  });

  test('a missing png is false (FileNotFoundError)', () => {
    expect(loadImageBinary('missing.png', () => null)).toBeNull();
  });
});

describe('branding values (payment_provider.py:33-45)', () => {
  test('the default name with the image only when truthy', () => {
    expect(defaultWorldlineBranding(null)).toEqual({ name: 'Worldline' });
    expect(defaultWorldlineBranding(new Uint8Array())).toEqual({ name: 'Worldline' });
    expect(defaultWorldlineBranding(PNG).image128).toBe(PNG);
  });

  test('the French name with the image only when truthy', () => {
    expect(frWorldlineBranding(null)).toEqual({ name: 'CAWL (Worldline)' });
    expect(frWorldlineBranding(new Uint8Array())).toEqual({ name: 'CAWL (Worldline)' });
    expect(frWorldlineBranding(PNG).image128).toBe(PNG);
  });
});

describe('_apply_worldline_branding (payment_provider.py:25-31)', () => {
  test('French companies write first, all others second', () => {
    const writes = applyWorldlineBranding(
      [provider(1, 'FR'), provider(2, 'BE'), provider(3, 'GP'), provider(4, null)],
      reader({ [FR_WORLDLINE_ICON_PATH]: PNG, [DEFAULT_WORLDLINE_ICON_PATH]: PNG }),
    );
    expect(writes).toHaveLength(2);
    expect(writes[0].providerIds).toEqual([1, 3]);
    expect(writes[0].values.name).toBe('CAWL (Worldline)');
    expect(writes[1].providerIds).toEqual([2, 4]);
    expect(writes[1].values.name).toBe('Worldline');
  });

  test('each group loads its own icon', () => {
    const loaded: string[] = [];
    applyWorldlineBranding([provider(1, 'FR'), provider(2, 'BE')], (imagePath) => {
      loaded.push(imagePath);
      return PNG;
    });
    expect(loaded).toEqual([FR_WORLDLINE_ICON_PATH, DEFAULT_WORLDLINE_ICON_PATH]);
  });

  test('a missing icon leaves the name only', () => {
    const writes = applyWorldlineBranding([provider(1, 'FR')], () => null);
    expect(writes[0].values).toEqual({ name: 'CAWL (Worldline)' });
  });

  test('no provider writes nothing', () => {
    let calls = 0;
    const writes = applyWorldlineBranding([], () => {
      calls += 1;
      return PNG;
    });
    expect(writes).toEqual([]);
    expect(calls).toBe(0);
  });
});

describe('create (payment_provider.py:10-15)', () => {
  test('only the Worldline provider is rebranded', () => {
    const writes = brandingForCreatedProviders(
      [provider(1, 'BE'), provider(2, 'BE', 'none')],
      () => PNG,
    );
    expect(writes).toHaveLength(1);
    expect(writes[0].providerIds).toEqual([1]);
  });

  test('no Worldline provider writes nothing', () => {
    expect(brandingForCreatedProviders([provider(2, 'BE', 'none')], () => PNG)).toEqual([]);
  });

  test('is_worldline_provider checks the technical code', () => {
    expect(isWorldlineProvider({ code: 'worldline' })).toBe(true);
    expect(isWorldlineProvider({ code: 'none' })).toBe(false);
  });
});
