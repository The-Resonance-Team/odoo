import { describe, expect, test } from 'bun:test';

import {
  ADDRESS_DETAILS_ROUTE,
  ADDRESS_PROPOSITIONS_ROUTE,
  createPlacesSession,
  generateSessionToken,
  type PlacesSessionParams,
} from '../index';

// Odoo 20 source: odoo-old/addons/google_address_autocomplete/static/src/google_places_session.js
// makeGooglePlacesSession :3-48.

describe('generateSessionToken', () => {
  test('matches the UUID template with a fixed random', () => {
    expect(generateSessionToken(() => 0)).toBe('00000000-0000-4000-8000-000000000000');
    expect(generateSessionToken(() => 0.5)).toBe('88888888-8888-4888-8888-888888888888');
  });

  test('is a version 4 UUID shape', () => {
    expect(generateSessionToken(() => 0.25)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});

describe('createPlacesSession', () => {
  test('reuses the token for propositions and renews it after details', async () => {
    const calls: { route: string; params: PlacesSessionParams }[] = [];
    let randomCall = 0;
    const session = createPlacesSession({
      rpc: async (route, params) => {
        calls.push({ route, params });
        return 'ok';
      },
      // 31 random draws per token: first token all 0.1, second all 0.9.
      random: () => (randomCall++ < 31 ? 0.1 : 0.9),
    });

    const params = { partial_address: 'Bourlottes' };
    await session.getAddressPropositions(params);
    expect(params).toEqual({ partial_address: 'Bourlottes' }); // not mutated
    expect(calls[0]).toEqual({
      route: ADDRESS_PROPOSITIONS_ROUTE,
      params: { partial_address: 'Bourlottes', session_id: '11111111-1111-4111-9111-111111111111' },
    });
    expect(session.sessionToken).toBe('11111111-1111-4111-9111-111111111111');

    await session.getAddressPropositions();
    expect(calls[1].params.session_id).toBe('11111111-1111-4111-9111-111111111111');

    await session.getAddressDetails({ address: 'Ramillies' });
    expect(calls[2]).toEqual({
      route: ADDRESS_DETAILS_ROUTE,
      params: {
        address: 'Ramillies',
        session_id: '11111111-1111-4111-9111-111111111111',
      },
    });
    expect(session.sessionToken).toBeUndefined();

    await session.getAddressPropositions();
    expect(calls[3].params.session_id).toBe('eeeeeeee-eeee-4eee-aeee-eeeeeeeeeeee');
    expect(session.sessionToken).toBe('eeeeeeee-eeee-4eee-aeee-eeeeeeeeeeee');
  });

  test('a caller-provided session id is forwarded without being stored', async () => {
    const calls: { route: string; params: PlacesSessionParams }[] = [];
    const session = createPlacesSession({
      rpc: async (route, params) => {
        calls.push({ route, params });
      },
      random: () => 0,
    });
    await session.getAddressPropositions({ session_id: 'external' });
    expect(calls[0].params.session_id).toBe('external');
    expect(session.sessionToken).toBeUndefined();
  });
});
