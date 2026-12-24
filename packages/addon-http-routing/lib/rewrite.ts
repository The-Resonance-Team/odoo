/**
 * `ir.http.url_rewrite`: the pure control flow around the router match.
 * The router itself stays with the caller through `RewriteMatcher`.
 */

export type RewriteMatchResult =
  | { kind: 'endpoint'; endpoint: unknown }
  | { kind: 'methodNotAllowed' }
  | { kind: 'redirect'; newUrl: string }
  | { kind: 'notFound' };

export type RewriteMatcher = (
  path: string,
  method: 'POST' | 'GET',
  queryArgs: unknown,
) => RewriteMatchResult;

export type UrlRewriteResult = { url: string; endpoint: unknown | null };

/**
 * Match POST first, retry GET on MethodNotAllowed, follow a RequestRedirect
 * (dropping its scheme and query string) and return the path as-is on
 * NotFound. The endpoint is the one of the final match, or null.
 */
export function urlRewrite(
  path: string,
  match: RewriteMatcher,
  queryArgs: unknown = null,
): UrlRewriteResult {
  let newUrl: string | null = null;
  let endpoint: unknown | null = null;
  let result = match(path, 'POST', queryArgs);
  if (result.kind === 'methodNotAllowed') {
    result = match(path, 'GET', queryArgs);
  }
  if (result.kind === 'redirect') {
    newUrl = result.newUrl.split('?')[0].slice(7);
    const rewritten = urlRewrite(newUrl, match, queryArgs);
    endpoint = rewritten.endpoint;
  } else if (result.kind === 'notFound') {
    newUrl = path;
  } else if (result.kind === 'endpoint') {
    endpoint = result.endpoint;
  }
  return { url: newUrl || path, endpoint };
}
