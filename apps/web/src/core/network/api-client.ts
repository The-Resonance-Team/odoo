// The frontend API client of the rewrite.
//
// The copied Odoo web client speaks to the backend through `rpc(url, params)`
// (see ./rpc.js), where the url is an Odoo controller path such as
// `/web/dataset/call_kw/<model>/<method>`. This client is the replacement
// transport: it parses those calls and dispatches them to the rewrite's REST
// API through a route registry. Routes are added as the API exposes them; an
// unmapped call fails loudly with the parsed call so the next port knows
// exactly what to wire.

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** An Odoo web-client RPC call, normalized from its url and params. */
export interface RpcCall {
  /** The original controller path, e.g. /web/dataset/call_kw/res.currency/search_read. */
  readonly url: string;
  /** The model of a call_kw, when the url names one. */
  readonly model?: string;
  /** The method of a call_kw. */
  readonly method?: string;
  readonly args: readonly unknown[];
  readonly kwargs: Readonly<Record<string, unknown>>;
  /** The full params object, for paths that are not call_kw. */
  readonly params: Readonly<Record<string, unknown>>;
}

/** The REST request a route maps a call to. */
export interface ApiRequest {
  readonly path: string;
  readonly method?: HttpMethod;
  readonly query?: Readonly<Record<string, string>>;
  readonly body?: unknown;
}

/** A route for one Odoo RPC call. */
export interface ApiRoute {
  /** The call this route serves: a model method, or a controller path. */
  readonly match?: { readonly model: string; readonly method: string } | { readonly url: string };
  /** A last-resort predicate, tried after every exact match. */
  readonly test?: (call: RpcCall) => boolean;
  /**
   * Serves the copied client's plain fetch() calls too (http_service), not
   * only rpc(): the logout and translations paths are fetched directly.
   */
  readonly http?: boolean;
  readonly request: (call: RpcCall) => ApiRequest;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly payload: unknown,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class UnmappedRpcError extends Error {
  constructor(readonly call: RpcCall) {
    super(
      `No API route for ${call.model ? `${call.model}.${call.method}` : call.url}: ` +
        'add it to the route registry of api-client.ts',
    );
    this.name = 'UnmappedRpcError';
  }
}

/** _parseCallKw: both /web/dataset/call_kw and /web/dataset/call_kw/<model>/<method>. */
export function parseRpcCall(url: string, params: Record<string, unknown> = {}): RpcCall {
  const callKw = url.match(/^\/web\/dataset\/call_kw(?:\/([^/]+)\/([^/]+))?$/);
  if (callKw) {
    const [, urlModel, urlMethod] = callKw;
    const model = urlModel ?? (typeof params.model === 'string' ? params.model : undefined);
    const method = urlMethod ?? (typeof params.method === 'string' ? params.method : undefined);
    return {
      url,
      model,
      method,
      args: Array.isArray(params.args) ? params.args : [],
      kwargs: (params.kwargs as Record<string, unknown>) ?? {},
      params,
    };
  }
  return { url, args: [], kwargs: {}, params };
}

export interface ApiClientOptions {
  readonly baseUrl?: string;
  readonly fetch?: typeof fetch;
  /** The CSRF token of the current session, read per request. */
  readonly csrfToken?: () => string | null;
  readonly routes?: readonly ApiRoute[];
}

export class ApiClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly csrfToken: () => string | null;
  private readonly routes: readonly ApiRoute[];

  constructor(options: ApiClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? '';
    this.fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.csrfToken = options.csrfToken ?? (() => null);
    this.routes = options.routes ?? [];
  }

  /** Finds the route of a call, model method first, then controller path. */
  routeFor(call: RpcCall): ApiRoute | undefined {
    if (call.model && call.method) {
      const byMethod = this.routes.find(
        (route) =>
          route.match !== undefined &&
          'model' in route.match &&
          route.match.model === call.model &&
          route.match.method === call.method,
      );
      if (byMethod) return byMethod;
    }
    const byUrl = this.routes.find(
      (route) => route.match !== undefined && 'url' in route.match && route.match.url === call.url,
    );
    if (byUrl) return byUrl;
    return this.routes.find((route) => route.test?.(call) ?? false);
  }

  /** Runs an Odoo RPC call against the new API. */
  async rpc<T>(
    url: string,
    params: Record<string, unknown> = {},
    signal?: AbortSignal,
  ): Promise<T> {
    const call = parseRpcCall(url, params);
    const route = this.routeFor(call);
    if (!route) throw new UnmappedRpcError(call);
    return this.send<T>(route.request(call), signal);
  }

  /** Sends one REST request, mapping failures to ApiError. */
  async send<T>(request: ApiRequest, signal?: AbortSignal): Promise<T> {
    const query = request.query ? `?${new URLSearchParams(request.query)}` : '';
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (request.body !== undefined) headers['Content-Type'] = 'application/json';
    const csrf = this.csrfToken();
    if (csrf) headers['X-CSRF-Token'] = csrf;
    const response = await this.fetchImpl(this.baseUrl + request.path + query, {
      method: request.method ?? 'GET',
      headers,
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
      credentials: 'include',
      signal,
    });
    const text = await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }
    if (!response.ok) {
      throw new ApiError(response.status, payload, `${response.status} ${response.statusText}`);
    }
    return payload as T;
  }
}
