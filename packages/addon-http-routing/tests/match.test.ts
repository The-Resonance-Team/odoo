// Ports of Odoo 20 addons/http_routing/models/ir_http.py _match (steps 1-9)
// as a pure plan. Expected values follow the branch order of the source.
import { describe, expect, test } from 'bun:test';

import {
  endpointIsFrontend,
  endpointIsFrontendMultilang,
  planLangMatch,
  planRematch,
  REROUTING_LIMIT,
} from '../index';
import type { LangMatchInput, LangMatchPlan } from '../index';

const langs = [
  { code: 'en_US', urlCode: 'en' },
  { code: 'fr_FR', urlCode: 'fr' },
];

const base: LangMatchInput = {
  path: '/contactus',
  method: 'GET',
  alreadyRewritten: false,
  matched: true,
  routing: { type: 'http', website: true },
  langs,
};

describe('routing endpoint flags', () => {
  test('website defaults to false and multilang to http', () => {
    expect(endpointIsFrontend({ type: 'http' })).toBe(false);
    expect(endpointIsFrontendMultilang({ type: 'http' })).toBe(false);
    expect(endpointIsFrontendMultilang({ type: 'http', website: true })).toBe(true);
    expect(endpointIsFrontendMultilang({ type: 'json', website: true })).toBe(false);
    expect(endpointIsFrontendMultilang({ type: 'json', website: true, multilang: true })).toBe(
      true,
    );
  });

  test('rerouting limit is the addon constant', () => {
    expect(REROUTING_LIMIT).toBe(10);
  });
});

describe('_match (ir_http.py:337-494)', () => {
  test('an already rewritten URL passes through', () => {
    expect(planLangMatch({ ...base, alreadyRewritten: true })).toEqual({
      kind: 'passthrough',
    });
  });

  test('a non-frontend endpoint is left alone', () => {
    expect(planLangMatch({ ...base, routing: { type: 'http', website: false } })).toEqual({
      kind: 'matched',
    });
  });

  test('default language without a URL language continues', () => {
    expect(planLangMatch(base)).toEqual({
      kind: 'continue',
      path: '/contactus',
      langCode: 'en_US',
    });
  });

  test('another context language redirects (303, step 5)', () => {
    expect(planLangMatch({ ...base, contextLang: 'fr_FR' })).toEqual({
      kind: 'redirect',
      location: '/fr/contactus',
      code: 303,
      cookie: 'fr_FR',
      appendQuery: true,
    });
  });

  test('a bot keeps the default language instead of redirecting', () => {
    expect(planLangMatch({ ...base, contextLang: 'fr_FR', isBot: true })).toEqual({
      kind: 'continue',
      path: '/contactus',
      langCode: 'en_US',
    });
  });

  test('POST is not redirected', () => {
    expect(planLangMatch({ ...base, method: 'POST', contextLang: 'fr_FR' })).toEqual({
      kind: 'continue',
      path: '/contactus',
      langCode: 'fr_FR',
    });
  });

  test('a cookie language is used when the context has none', () => {
    expect(planLangMatch({ ...base, cookieLang: 'fr' })).toEqual({
      kind: 'redirect',
      location: '/fr/contactus',
      code: 303,
      cookie: 'fr_FR',
      appendQuery: true,
    });
  });

  test('an unavailable context language falls back to the cookie', () => {
    expect(planLangMatch({ ...base, contextLang: 'de_DE', cookieLang: 'fr' })).toEqual({
      kind: 'redirect',
      location: '/fr/contactus',
      code: 303,
      cookie: 'fr_FR',
      appendQuery: true,
    });
  });

  test('the default language in the URL redirects it away (303, step 6)', () => {
    expect(planLangMatch({ ...base, matched: false, path: '/en/contactus' })).toEqual({
      kind: 'redirect',
      location: '/contactus',
      code: 303,
      cookie: 'en_US',
      appendQuery: true,
    });
  });

  test('a valid non-default language is rewritten away (step 9)', () => {
    expect(planLangMatch({ ...base, matched: false, path: '/fr/contactus' })).toEqual({
      kind: 'rewrite',
      path: '/contactus',
      langCode: 'fr_FR',
    });
  });

  test('a language alias redirects to its url code (301, step 7)', () => {
    const expected: LangMatchPlan = {
      kind: 'redirect',
      location: '/fr/contactus',
      code: 301,
      cookie: 'fr_FR',
      appendQuery: true,
    };
    expect(planLangMatch({ ...base, matched: false, path: '/fr_FR/contactus' })).toEqual(expected);
    expect(planLangMatch({ ...base, matched: false, path: '/fr_WHATEVER/contactus' })).toEqual(
      expected,
    );
  });

  test('homepage with a trailing slash loses it (301, step 8)', () => {
    expect(planLangMatch({ ...base, matched: false, path: '/fr/' })).toEqual({
      kind: 'redirect',
      location: '/fr',
      code: 301,
      cookie: 'en_US',
      appendQuery: true,
    });
  });

  test('an unknown language prefix continues for the default language', () => {
    expect(planLangMatch({ ...base, matched: false, path: '/xx/contactus' })).toEqual({
      kind: 'continue',
      path: '/xx/contactus',
      langCode: 'en_US',
    });
  });

  test('an unknown language prefix redirects when another language is requested', () => {
    expect(
      planLangMatch({ ...base, matched: false, path: '/xx/contactus', contextLang: 'fr_FR' }),
    ).toEqual({
      kind: 'redirect',
      location: '/fr/xx/contactus',
      code: 303,
      cookie: 'fr_FR',
      appendQuery: true,
    });
  });

  test('a path without a language segment continues for the default language', () => {
    expect(planLangMatch({ ...base, matched: false, path: '/contactus' })).toEqual({
      kind: 'continue',
      path: '/contactus',
      langCode: 'en_US',
    });
  });

  test('double slashes are merged (301)', () => {
    expect(planLangMatch({ ...base, path: '/fr//contactus' })).toEqual({
      kind: 'redirect',
      location: '/fr/contactus',
      code: 301,
      cookie: null,
      appendQuery: false,
    });
  });

  test('POST keeps double slashes', () => {
    expect(planLangMatch({ ...base, method: 'POST', path: '/fr//contactus' })).toEqual({
      kind: 'continue',
      path: '/fr//contactus',
      langCode: 'en_US',
    });
  });

  test('a non-multilang frontend endpoint is not redirected', () => {
    expect(
      planLangMatch({
        ...base,
        path: '/fr/x',
        routing: { type: 'http', website: true, multilang: false },
        contextLang: 'fr_FR',
      }),
    ).toEqual({ kind: 'continue', path: '/fr/x', langCode: 'fr_FR' });
  });

  test('a json website endpoint is not multilang by default', () => {
    expect(
      planLangMatch({
        ...base,
        routing: { type: 'json', website: true },
        contextLang: 'fr_FR',
      }),
    ).toEqual({ kind: 'continue', path: '/contactus', langCode: 'fr_FR' });
  });

  test('no active language yields a null lang', () => {
    expect(planLangMatch({ ...base, langs: [] })).toEqual({
      kind: 'continue',
      path: '/contactus',
      langCode: null,
    });
  });

  test('rematch turns a NotFound into a frontend 404', () => {
    expect(planRematch(true)).toEqual({ kind: 'matched' });
    expect(planRematch(false)).toEqual({ kind: 'notFoundFrontend' });
  });
});
