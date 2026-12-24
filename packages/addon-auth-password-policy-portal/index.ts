// Public entry point: pure ports of Odoo 20 auth_password_policy_portal
// behavior. Implementation lives in lib/ and is private (packages/README.md).
// The portal controller, ir.http model, QWeb views, assets and translations
// stay with the caller; docs/diff/auth_password_policy_portal.md maps every
// method to ported or gap.

// controllers.py: the portal layout value read from the config parameter.
export {
  DEFAULT_PASSWORD_MINIMUM_LENGTH,
  PASSWORD_MINIMUM_LENGTH_KEY,
  PASSWORD_MINIMUM_LENGTH_PARAM,
  parseOdooConfigInt,
  preparePortalLayoutValues,
  readPasswordMinimumLength,
} from './lib/portal-layout';

// models/ir_http.py: the frontend translation module list.
export {
  getFrontendTranslationModules,
  PASSWORD_POLICY_FRONTEND_MODULE,
} from './lib/translation-modules';
