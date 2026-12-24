/** Routing endpoint metadata shared by the match and multilang helpers. */

export type RoutingInfo = {
  type: string;
  website?: boolean;
  multilang?: boolean;
};

export type RoutingEndpoint = { routing: RoutingInfo };

/** `routing.get('website', False)`. */
export function endpointIsFrontend(routing: RoutingInfo): boolean {
  return routing.website ?? false;
}

/**
 * `routing.get('multilang', routing['type'] == 'http')`, guarded by the
 * frontend flag: a non-website endpoint is never multilang.
 */
export function endpointIsFrontendMultilang(routing: RoutingInfo): boolean {
  return endpointIsFrontend(routing) && (routing.multilang ?? routing.type === 'http');
}
