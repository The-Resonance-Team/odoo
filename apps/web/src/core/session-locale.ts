// The localization identity of the booted session.
//
// The copied web client reads Odoo's res.lang parameters from the
// /web/webclient/translations response, but the API answers the same empty
// hash for every request, so LocalizationPlugin skips applying them and
// entry.js applies them itself. These helpers pick the language from the
// session so the parameters requested and the locale set agree.

/** The session fields that carry a language. */
export interface SessionLanguageSource {
  readonly user_context?: Readonly<Record<string, unknown>>;
  readonly bundle_params?: Readonly<Record<string, string>>;
}

/** The session's language: the user's, else the bundle's, else Odoo's en_US. */
export function sessionLanguage(session: SessionLanguageSource): string {
  const user = session.user_context?.lang;
  if (typeof user === 'string' && user !== '') return user;
  const bundle = session.bundle_params?.lang;
  return typeof bundle === 'string' && bundle !== '' ? bundle : 'en_US';
}
