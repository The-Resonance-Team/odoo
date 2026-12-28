// Shared constants of the Odoo 20 microsoft_outlook addon.
// Sources: microsoft_outlook_mixin.py:22-35, 49-75, 116-119, 162-165, 186-195,
// 207-211; ir_mail_server.py:15-17, 60-63, 93-97; fetchmail_server.py:14-16, 31-35;
// res_users.py:19-24; res_config_settings.py:10-11.

/** OUTLOOK_TOKEN_REQUEST_TIMEOUT (microsoft_outlook_mixin.py:22). */
export const OUTLOOK_TOKEN_REQUEST_TIMEOUT = 5;

/** OUTLOOK_TOKEN_VALIDITY_THRESHOLD (microsoft_outlook_mixin.py:23): the request timeout plus 5s of renewal slack. */
export const OUTLOOK_TOKEN_VALIDITY_THRESHOLD = OUTLOOK_TOKEN_REQUEST_TIMEOUT + 5;

/** _DEFAULT_OUTLOOK_IAP_ENDPOINT (microsoft_outlook_mixin.py:35). */
export const DEFAULT_OUTLOOK_IAP_ENDPOINT = 'https://outlook.api.odoo.com';

/** Default Microsoft authorization endpoint (microsoft_outlook_mixin.py:278). */
export const OUTLOOK_DEFAULT_ENDPOINT = 'https://login.microsoftonline.com/common/oauth2/v2.0/';

/** OAuth callback paths (microsoft_outlook_mixin.py:64, 100, 186; controllers/main.py:20, 56). */
export const OUTLOOK_CONFIRM_PATH = '/microsoft_outlook/confirm';
export const OUTLOOK_IAP_CONFIRM_PATH = '/microsoft_outlook/iap_confirm';

/** IAP paths (microsoft_outlook_mixin.py:111, 210). */
export const OUTLOOK_IAP_AUTHORIZE_PATH = '/api/mail_oauth/1/outlook';
export const OUTLOOK_IAP_ACCESS_TOKEN_PATH = '/api/mail_oauth/1/outlook_access_token';

/** ir.config_parameter keys (res_config_settings.py:10-11; microsoft_outlook_mixin.py:45-47, 86-89, 100-105, 160-162, 205-208, 277-278). */
export const OUTLOOK_CLIENT_ID_PARAM = 'microsoft_outlook_client_id';
export const OUTLOOK_CLIENT_SECRET_PARAM = 'microsoft_outlook_client_secret';
export const OUTLOOK_IAP_ENDPOINT_PARAM = 'mail.server.outlook.iap.endpoint';
export const OUTLOOK_ENDPOINT_PARAM = 'microsoft_outlook.endpoint';
export const DATABASE_UUID_PARAM = 'database.uuid';

/** CSRF scope of _get_outlook_csrf_token (microsoft_outlook_mixin.py:271). */
export const OUTLOOK_CSRF_SCOPE = 'microsoft_outlook_oauth';

/** The per-model scope the mixin appends after the common scopes (ir_mail_server.py:15, fetchmail_server.py:14). */
export const OUTLOOK_SMTP_SCOPE = 'https://outlook.office.com/SMTP.Send';
export const OUTLOOK_IMAP_SCOPE = 'https://outlook.office.com/IMAP.AccessAsUser.All';

/** Common scopes that always prefix the model scope (microsoft_outlook_mixin.py:68, 171). */
export const OUTLOOK_COMMON_SCOPE_PREFIX =
  'openid email offline_access https://outlook.office.com/User.read';

/** Outgoing mail server defaults (ir_mail_server.py:60-63). */
export const OUTLOOK_SMTP_HOST = 'smtp.outlook.com';
export const OUTLOOK_SMTP_PORT = 587;

/** Personal mail server defaults (res_users.py:20-24). */
export const OUTLOOK_PERSONAL_SMTP_HOST = 'smtp-mail.outlook.com';

/** Incoming mail server defaults (fetchmail_server.py:31-35). */
export const OUTLOOK_IMAP_HOST = 'imap.outlook.com';
export const OUTLOOK_IMAP_PORT = 993;

/** Shared UserError texts (microsoft_outlook_mixin.py:119, 198, 225, 238). */
export const OUTLOOK_IAP_CONTACT_ERROR =
  'Oops, we could not authenticate you. Please try again later.';
export const OUTLOOK_TOKEN_FETCH_ERROR = 'An error occurred when fetching the access token. %s';

/** The personal outgoing server per-minute limit default (ir_mail_server.py:96). */
export const OUTLOOK_PERSONAL_LIMIT_MINUTES_DEFAULT = 10;
