// Google Places session token lifecycle.
// Source: odoo-old/addons/google_address_autocomplete/static/src/google_places_session.js
// makeGooglePlacesSession :3-48.

/** Route of the address propositions RPC (:29). */
export const ADDRESS_PROPOSITIONS_ROUTE = '/autocomplete/address';

/** Route of the address details RPC (:38). */
export const ADDRESS_DETAILS_ROUTE = '/autocomplete/address_full';

/** Parameters of one RPC; session_id is added by the session. */
export interface PlacesSessionParams {
  session_id?: string;
  [key: string]: unknown;
}

/**
 * Port of generateUUID (:16-22): the version-4 template with `random` in
 * place of Math.random, so the token is deterministic in tests.
 */
export function generateSessionToken(random: () => number = Math.random): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const r = (random() * 16) | 0;
    const v = character === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface PlacesSessionDeps {
  /** The web `rpc`; the network call is the caller's. */
  readonly rpc: (route: string, params: PlacesSessionParams) => Promise<unknown>;
  readonly random?: () => number;
}

export interface PlacesSession {
  /** The current token, undefined once a details call concluded the session. */
  readonly sessionToken: string | undefined;
  getAddressPropositions(params?: PlacesSessionParams): Promise<unknown>;
  getAddressDetails(params?: PlacesSessionParams): Promise<unknown>;
}

/**
 * Port of makeGooglePlacesSession (:3-48).
 *
 * A propositions call reuses the current token or starts one; a details call
 * does the same and then concludes the session (:24-39). Unlike Odoo, the
 * params object is not mutated: a copy carrying session_id is passed on.
 */
export function createPlacesSession(deps: PlacesSessionDeps): PlacesSession {
  const random = deps.random ?? Math.random;
  let current: string | undefined;

  function withSession(params: PlacesSessionParams): PlacesSessionParams {
    if (params.session_id) {
      return params;
    }
    current = current || generateSessionToken(random);
    return { ...params, session_id: current };
  }

  return {
    get sessionToken() {
      return current;
    },
    getAddressPropositions(params = {}) {
      return deps.rpc(ADDRESS_PROPOSITIONS_ROUTE, withSession(params));
    },
    async getAddressDetails(params = {}) {
      const paramsWithSession = withSession(params);
      current = undefined;
      return deps.rpc(ADDRESS_DETAILS_ROUTE, paramsWithSession);
    },
  };
}
