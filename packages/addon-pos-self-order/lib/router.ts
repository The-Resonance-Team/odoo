// Pure router path parsing/matching and language-path helpers from router.js and
// self_order_router_service.js. History, window/location and Owl stay with the caller.
// Sources: odoo-old/addons/pos_self_order/static/src/app/router.js:6-95;
// services/self_order_router_service.js:60-93.

export function parseRouteParams(
  matches: readonly string[],
  paramSpecs: readonly { readonly type: string; readonly name: string }[],
): Record<string, number | string> {
  const result: Record<string, number | string> = {};
  const length = Math.min(matches.length, paramSpecs.length);
  for (let index = 0; index < length; index += 1) {
    const match = matches[index]!;
    const spec = paramSpecs[index]!;
    if (spec.type === 'int') result[spec.name] = parseInt(match);
    else if (spec.type === 'string') result[spec.name] = match;
    else throw new Error(`Unknown type ${spec.type}`);
  }
  return result;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface RouteDefinition {
  readonly name: string;
  readonly route: string;
}

export function buildRouteDefinition(
  name: string,
  route: string,
): {
  readonly name: string;
  readonly route: string;
  readonly paramSpecs: readonly { readonly type: string; readonly name: string }[];
  readonly regex: RegExp;
} {
  const languagePrefix = '^(?:/([a-zA-Z]{2}(?:_[a-zA-Z]{2})?))?';
  const paramStrings = route.match(/\{\w+:\w+\}/g);
  if (!paramStrings) {
    return { name, route, paramSpecs: [], regex: new RegExp(`${languagePrefix}${route}$`) };
  }
  const paramSpecs = paramStrings.map((paramString) => {
    const match = paramString.match(/(\w+):(\w+)/)!;
    return { type: match[1]!, name: match[2]! };
  });
  const regex = new RegExp(
    `${languagePrefix}${route
      .split(/\{\w+:\w+\}/)
      .map((part) => escapeRegExp(part))
      .join('([^/]+)')}$`,
  );
  return { name, route, paramSpecs, regex };
}

/** `matchURL` (router.js:75-95). */
export function matchRoutePath(
  path: string,
  routes: readonly ReturnType<typeof buildRouteDefinition>[],
):
  | {
      readonly activeSlot: string;
      readonly matched: true;
      readonly slotProps: Record<string, number | string>;
    }
  | {
      readonly activeSlot: 'default';
      readonly matched: false;
      readonly slotProps: Record<string, never>;
    } {
  for (const route of routes) {
    const match = path.match(route.regex);
    if (match) {
      return {
        activeSlot: route.name,
        matched: true,
        slotProps: parseRouteParams(match.slice(2) as string[], route.paramSpecs),
      };
    }
  }
  return { activeSlot: 'default', matched: false, slotProps: {} };
}

/** `SelfOrderRouter.navigate` path substitution (self_order_router_service.js:60-72). */
export function buildRoutePath(
  route: string,
  routeParams: Readonly<Record<string, unknown>>,
): string {
  return route.replace(/\{\w+:(\w+)\}/g, (_match, paramName: string) =>
    String(routeParams[paramName]),
  );
}

/** `SelfOrderRouter.customLink` absolute vs relative decision (service:79-93). */
export function customLinkIsAbsolute(linkUrl: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(linkUrl);
}

/** PosDataPlugin database name and IndexedDB enablement (pos_data_plugin.js:20-50). */
export function posSelfDataDatabaseName(accessToken: string): string {
  return `pos-self-order-${accessToken}`;
}
export function posSelfUsesIndexedDb(mode: string): boolean {
  return mode === 'mobile';
}
