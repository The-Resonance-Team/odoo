import { describe, expect, test } from 'bun:test';

import { calculatePartnerDistance } from '@odoo/addon-website-sale-collect';

// utils.py:58-76.
describe('calculate_partner_distance (utils.py:58-76)', () => {
  test('the same point is zero kilometers away', () => {
    expect(
      calculatePartnerDistance({ latitude: 1, longitude: 2 }, { latitude: 1, longitude: 2 }),
    ).toBe(0);
  });

  test('one degree of longitude on the equator is R * pi / 180', () => {
    expect(
      calculatePartnerDistance({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 }),
    ).toBeCloseTo((6371 * Math.PI) / 180, 10);
  });

  test('one degree of latitude is the same distance', () => {
    expect(
      calculatePartnerDistance({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 }),
    ).toBeCloseTo((6371 * Math.PI) / 180, 10);
  });

  test('the distance is symmetric', () => {
    const brussels = { latitude: 50.8503, longitude: 4.3517 };
    const paris = { latitude: 48.8566, longitude: 2.3522 };
    expect(calculatePartnerDistance(brussels, paris)).toBeCloseTo(
      calculatePartnerDistance(paris, brussels),
      10,
    );
  });
});
