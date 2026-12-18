// The Odoo web client reads the session from the global set by the server
// before any module loads (session.js deletes it on first read).
//
// The session comes from the rewrite's API (GET /session) through the API
// client's route registry; when the API is unreachable (a static build or a
// frontend-only dev run) the client boots anonymous instead of inventing a user.
import { ApiClient } from './core/network/api-client';
import { routes } from './core/network/routes';
import { ANONYMOUS_SESSION, toOdooSession } from './core/session';

const client = new ApiClient({ routes });

export async function loadSession() {
  globalThis.odoo ||= {};
  if (globalThis.odoo.__session_info__) return;
  try {
    const payload = await client.rpc('/web/session/get_session_info', {});
    globalThis.odoo.__session_info__ = toOdooSession(payload);
  } catch (error) {
    console.warn('web: using an anonymous session', error);
    globalThis.odoo.__session_info__ = toOdooSession(ANONYMOUS_SESSION);
  }
}
