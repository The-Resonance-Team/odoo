// The per-session webauthn challenge of Odoo 20 auth_passkey.
//
// Source: addons/auth_passkey/models/auth_passkey_key.py:61-66 and 75-83,
// 99-113 (pinned 67611077d3ee). The HTTP session itself is the caller's; this
// module needs only pop/set.

import { PasskeyError } from './errors';

/** AccessDenied message when the session has no challenge (auth_passkey_key.py:65). */
export const MISSING_CHALLENGE_MESSAGE = 'Cannot find a challenge for this session';

/** The session key Odoo uses (auth_passkey_key.py:63, 82, 112). */
export const WEBAUTHN_CHALLENGE_KEY = 'webauthn_challenge';

/** The part of request.session the challenge code uses. */
export interface ChallengeSession {
  pop(key: string): string | null | undefined;
  set(key: string, value: string): void;
}

/**
 * _get_session_challenge (auth_passkey_key.py:61-66): pop the challenge; a
 * missing or empty value raises AccessDenied.
 */
export function takeChallenge(session: ChallengeSession): string {
  const challenge = session.pop(WEBAUTHN_CHALLENGE_KEY);
  if (!challenge) {
    throw new PasskeyError('missing-challenge', MISSING_CHALLENGE_MESSAGE);
  }
  return challenge;
}

/** The session write in _start_auth/_start_registration (auth_passkey_key.py:82, 112). */
export function storeChallenge(session: ChallengeSession, challenge: string): void {
  session.set(WEBAUTHN_CHALLENGE_KEY, challenge);
}
