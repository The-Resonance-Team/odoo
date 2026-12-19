import { describe, expect, test } from 'bun:test';

import {
  MISSING_CHALLENGE_MESSAGE,
  WEBAUTHN_CHALLENGE_KEY,
  PasskeyError,
  takeChallenge,
  storeChallenge,
} from '../index';
import { MapSession } from './session';

// Odoo 20 source: models/auth_passkey_key.py:61-66, 82, 112.
describe('session challenge (auth_passkey_key.py:61-66)', () => {
  test('stores under webauthn_challenge and pops it once', () => {
    const session = new MapSession();
    storeChallenge(session, 'abc');
    expect(session.values.get(WEBAUTHN_CHALLENGE_KEY)).toBe('abc');
    expect(takeChallenge(session)).toBe('abc');
    expect(session.values.has(WEBAUTHN_CHALLENGE_KEY)).toBe(false);
  });

  test('a missing challenge raises AccessDenied with the Odoo message', () => {
    const session = new MapSession();
    expect(() => takeChallenge(session)).toThrow(MISSING_CHALLENGE_MESSAGE);
    try {
      takeChallenge(session);
    } catch (error) {
      expect(error).toBeInstanceOf(PasskeyError);
      expect((error as PasskeyError).code).toBe('missing-challenge');
    }
  });

  test('an empty challenge is falsy and also raises', () => {
    const session = new MapSession();
    storeChallenge(session, '');
    expect(() => takeChallenge(session)).toThrow(MISSING_CHALLENGE_MESSAGE);
  });
});
