// The Odoo web client reads the session from the global set by the server
// before any module loads (session.js deletes it on first read).
//
// The session now comes from the rewrite's API (GET /session); when the API is
// unreachable (a static build or a frontend-only dev run) the client boots
// anonymous instead of inventing a user.
import { toOdooSession } from './core/session';

globalThis.odoo ||= {};

async function loadSession() {
  try {
    const response = await fetch('/session', {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error('session request failed with ' + response.status);
    return toOdooSession(await response.json());
  } catch (error) {
    console.warn('web: using an anonymous session', error);
    return toOdooSession({ authenticated: false, user: null, expiresAt: null });
  }
}

globalThis.odoo.__session_info__ ||= await loadSession();
