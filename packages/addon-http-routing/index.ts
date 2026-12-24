// Public entry point: pure ports of Odoo 20 http_routing behavior.
// Implementation lives in lib/ and is private (packages/README.md). The
// request object, router, ORM records, QWeb rendering, controllers, views and
// assets are not ported; docs/diff/http_routing.md maps every method to
// ported, gap or out of scope.

export type { SlugPlan, Unslugged } from './lib/slug';
export { planSlug, resolveModelId, UNSLUG_ROUTE_PATTERN, unslug, unslugUrl } from './lib/slug';

export type { LangLike } from './lib/langs';
export {
  defaultLangCode,
  frontendLangs,
  langCodesByUrlCode,
  nearestLang,
  resolveLangUrlCode,
  urlCodesByLang,
} from './lib/langs';

export type { RoutingEndpoint, RoutingInfo } from './lib/routing';
export { endpointIsFrontend, endpointIsFrontendMultilang } from './lib/routing';

export type { EndpointResolver, UrlLangInput, UrlLocalizedInput } from './lib/urls';
export { isMultilangUrl, urlFor, urlLang, urlLocalized } from './lib/urls';

export type { LangMatchInput, LangMatchPlan } from './lib/match';
export { planLangMatch, planRematch, REROUTING_LIMIT } from './lib/match';

export type {
  FrontendCookie,
  FrontendDispatchPlan,
  SlugRedirectInput,
  SlugRedirectPlan,
} from './lib/dispatch';
export { planFrontendDispatch, planSlugRedirect } from './lib/dispatch';

export type { ExceptionCodeValues, ExceptionLike } from './lib/errors';
export {
  errorFallbackTemplateName,
  errorTemplateName,
  exceptionCodeValues,
  HTTP_ERROR_FALLBACK_CODE,
  HTTP_ERROR_TEMPLATE,
  shouldHandleFrontendError,
} from './lib/errors';

export type { RewriteMatchResult, RewriteMatcher, UrlRewriteResult } from './lib/rewrite';
export { urlRewrite } from './lib/rewrite';

export { HTTP_QWEB_HELPERS } from './lib/qweb';

export {
  appendTranslationModules,
  TRANSLATION_FRONTEND_MODULES,
  TRANSLATION_FRONTEND_MODULES_DOMAIN,
  TRANSLATION_URL,
  translationFrontendModules,
} from './lib/translations';
