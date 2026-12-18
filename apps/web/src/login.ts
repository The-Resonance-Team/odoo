// The login page of the rewrite's web client.
//
// Odoo renders web.login on the server; this SPA has no server rendering, so
// the same form (oe_login_form with login/password) is built here and posts to
// Odoo's /web/session/authenticate route through the API client's registry.
import { ApiClient, ApiError } from './core/network/api-client';
import { routes } from './core/network/routes';

import type { ApiSession } from './core/session';

export interface LoginOptions {
  /** The anonymous session, for the db name and the last login. */
  readonly session?: ApiSession;
  readonly client?: ApiClient;
  /** Navigation target after a successful login; defaults to ?redirect= or '/'. */
  readonly redirect?: string;
}

const STYLE = `
  .o_login_root { min-height: 100vh; display: flex; align-items: center; justify-content: center;
    background: #f9f9fb; font-family: system-ui, sans-serif; }
  .o_login_card { width: min(420px, calc(100vw - 2rem)); padding: 2rem; background: #fff;
    border: 1px solid #e7e7ee; border-radius: 8px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06); }
  .o_login_card h1 { font-size: 1.5rem; margin: 0 0 1.5rem; }
  .o_login_card label { display: block; margin-bottom: 0.25rem; font-weight: 600; }
  .o_login_card input { width: 100%; box-sizing: border-box; padding: 0.5rem 0.75rem;
    border: 1px solid #ced4da; border-radius: 4px; font: inherit; }
  .o_login_card .field { margin-bottom: 1rem; }
  .o_login_card button { width: 100%; padding: 0.5rem 0.75rem; border: 0; border-radius: 4px;
    background: #714b67; color: #fff; font: inherit; cursor: pointer; }
  .o_login_card button:disabled { opacity: 0.6; cursor: progress; }
  .o_login_card .error { padding: 0.5rem 0.75rem; border-radius: 4px; background: #f8d7da;
    color: #58151c; }
`;

/**
 * A same-origin path, or null. Parsed as a URL because browsers normalize
 * more than a leading // to another origin: /\evil.example (a backslash) is
 * https://evil.example/. The origin is this page's.
 */
export function sameOriginPath(value: string | null | undefined): string | null {
  if (!value) return null;
  const origin = globalThis.location?.origin ?? 'http://same-origin.invalid';
  try {
    const url = new URL(value, origin);
    return url.origin === origin ? url.pathname + url.search + url.hash : null;
  } catch {
    return null;
  }
}

/** Replaces the page with the login form; a successful login reloads into the webclient. */
export function renderLogin(options: LoginOptions = {}): void {
  const client = options.client ?? new ApiClient({ routes });
  const redirect =
    sameOriginPath(options.redirect) ??
    sameOriginPath(new URLSearchParams(globalThis.location?.search ?? '').get('redirect')) ??
    '/';
  const root = document.createElement('div');
  root.className = 'o_login_root';
  root.innerHTML = `
    <style>${STYLE}</style>
    <main class="o_login_card">
      <h1>Odoo</h1>
      <form class="oe_login_form" role="form">
        <div class="field">
          <label for="login">Email</label>
          <input id="login" name="login" type="text" autocomplete="username" required />
        </div>
        <div class="field">
          <label for="password">Password</label>
          <input id="password" name="password" type="password" autocomplete="current-password" required />
        </div>
        <p class="error" role="alert" hidden></p>
        <button type="submit">Log in</button>
      </form>
    </main>`;
  const form = root.querySelector('form') as HTMLFormElement;
  const loginInput = root.querySelector('#login') as HTMLInputElement;
  const passwordInput = root.querySelector('#password') as HTMLInputElement;
  const button = root.querySelector('button') as HTMLButtonElement;
  const error = root.querySelector('.error') as HTMLParagraphElement;
  loginInput.value = options.session?.username ?? '';
  if (loginInput.value) passwordInput.focus();
  else loginInput.focus();
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    error.hidden = true;
    button.disabled = true;
    try {
      await client.rpc('/web/session/authenticate', {
        db: options.session?.db ?? '',
        login: loginInput.value,
        password: passwordInput.value,
      });
      globalThis.location?.assign(redirect);
    } catch (cause) {
      button.disabled = false;
      error.textContent =
        cause instanceof ApiError && cause.status === 401
          ? 'Wrong login/password'
          : cause instanceof ApiError && cause.status === 429
            ? 'Too many attempts, please try again later'
            : 'Could not reach the server';
      error.hidden = false;
    }
  });
  document.body.replaceChildren(root);
}
