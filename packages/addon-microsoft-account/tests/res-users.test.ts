import { describe, expect, test } from 'bun:test';

import { computeMicrosoftTokenValidity } from '../index';

// Covers addons/microsoft_account/models/res_users.py:17-22 (pinned 67611077d3ee).

describe('_set_microsoft_auth_tokens validity (:21)', () => {
  test('a ttl shifts the current time by that many seconds', () => {
    const now = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
    expect(computeMicrosoftTokenValidity(now, 3600)).toEqual(
      new Date(Date.UTC(2026, 0, 1, 1, 0, 0)),
    );
    expect(computeMicrosoftTokenValidity(now, 1.5)).toEqual(
      new Date(Date.UTC(2026, 0, 1, 0, 0, 1, 500)),
    );
  });

  test('a falsy ttl gives no validity, like Python False', () => {
    const now = new Date(Date.UTC(2026, 0, 1));
    expect(computeMicrosoftTokenValidity(now, 0)).toBeNull();
    expect(computeMicrosoftTokenValidity(now, null)).toBeNull();
    expect(computeMicrosoftTokenValidity(now, undefined)).toBeNull();
  });

  test('the current time is not mutated', () => {
    const now = new Date(Date.UTC(2026, 0, 1));
    computeMicrosoftTokenValidity(now, 60);
    expect(now).toEqual(new Date(Date.UTC(2026, 0, 1)));
  });
});
