// Routes the web client's plain fetch() calls through the API route registry.
//
// http_service.js (logout, translations) calls browser.fetch directly, which
// would bypass the rpc bridge. This wraps window.fetch: a URL that has an
// ApiRoute marked `http` is dispatched by the ApiClient like any rpc call,
// and everything else goes to the original fetch untouched.
import { ApiClient, parseRpcCall } from './api-client';
import { routes } from './routes';

import type { ApiRoute, RpcCall } from './api-client';

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface HttpBridgeOptions {
  /** The object whose fetch is wrapped; window by default. */
  readonly target?: { fetch: FetchLike };
  /** Base for relative URLs, needed only when the target has no location. */
  readonly base?: string;
  readonly client?: ApiClient;
}

const httpRoutes = (): ApiRoute[] => routes.filter((route) => route.http === true);

/**
 * The Odoo call of a fetch input: its path plus its search params, which are
 * Odoo parameters (translations carries ?lang=), never part of the route.
 */
function callOf(input: RequestInfo | URL, base: string): RpcCall {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(raw, base);
  return parseRpcCall(url.pathname, Object.fromEntries(url.searchParams));
}

/**
 * Installs the fetch bridge and returns a function restoring the previous
 * fetch (used by tests). Responses stay real Response objects: the copied
 * code reads response.url after the logout post, so the redirect target the
 * API returns becomes the response URL.
 */
export function installHttpBridge(options: HttpBridgeOptions = {}): () => void {
  const target = options.target ?? (globalThis as { fetch: FetchLike });
  const original = target.fetch.bind(target) as FetchLike;
  const base = options.base ?? globalThis.location?.origin ?? 'http://localhost';
  const client =
    options.client ??
    new ApiClient({ routes: httpRoutes(), fetch: original as unknown as typeof fetch });
  target.fetch = async (input, init) => {
    const call = callOf(input, base);
    const route = client.routeFor(call);
    if (route === undefined) return original(input, init);
    const payload = await client.send<{ redirect?: string } | Response | null>(route.request(call));
    // A raw route (images) answers with the API response itself: bytes and
    // their headers must reach the caller unchanged.
    if (payload instanceof Response) return payload;
    const response = new Response(JSON.stringify(payload ?? null), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
    // http_service's 'url' read method returns response.url (Odoo's post
    // answers a redirect); give it the navigation target as data.
    Object.defineProperty(response, 'url', {
      value: typeof payload?.redirect === 'string' ? payload.redirect : call.url,
    });
    return response;
  };
  return () => {
    target.fetch = original;
  };
}
