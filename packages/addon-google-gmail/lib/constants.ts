// Shared constants of the Odoo 20 google_gmail addon.
// Sources: google_gmail_mixin.py:16-33, 53-55, 106-108, 183-186, 216, 274;
// res_config_settings.py:10-11; ir_mail_server.py:38-40; fetchmail_server.py:31-34.

/** GMAIL_TOKEN_REQUEST_TIMEOUT (google_gmail_mixin.py:16). */
export const GMAIL_TOKEN_REQUEST_TIMEOUT = 5;

/** GMAIL_TOKEN_VALIDITY_THRESHOLD (google_gmail_mixin.py:18-20): the request timeout plus 5s of renewal slack. */
export const GMAIL_TOKEN_VALIDITY_THRESHOLD = GMAIL_TOKEN_REQUEST_TIMEOUT + 5;

/** _SERVICE_SCOPE (google_gmail_mixin.py:30-32): SMTP and IMAP need https://mail.google.com/. */
export const GMAIL_SERVICE_SCOPE =
  'https://mail.google.com/ https://www.googleapis.com/auth/userinfo.email';

/** _DEFAULT_GMAIL_IAP_ENDPOINT (google_gmail_mixin.py:33). */
export const DEFAULT_GMAIL_IAP_ENDPOINT = 'https://gmail.api.odoo.com';

/** Authorization endpoint of _compute_gmail_uri (google_gmail_mixin.py:53). */
export const GMAIL_AUTHORIZE_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';

/** Token endpoint posted to by _fetch_gmail_token (google_gmail_mixin.py:185-186). */
export const GMAIL_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

/** OAuth callback paths (google_gmail_mixin.py:55, 106, 183; controllers/main.py:20, 56). */
export const GMAIL_CONFIRM_PATH = '/google_gmail/confirm';
export const GMAIL_IAP_CONFIRM_PATH = '/google_gmail/iap_confirm';

/** IAP paths (google_gmail_mixin.py:108, 216). */
export const GMAIL_IAP_AUTHORIZE_PATH = '/api/mail_oauth/1/gmail';
export const GMAIL_IAP_ACCESS_TOKEN_PATH = '/api/mail_oauth/1/gmail_access_token';

/** ir.config_parameter keys (res_config_settings.py:10-11; google_gmail_mixin.py:44-45, 94-98, 160-161, 211-213). */
export const GMAIL_CLIENT_ID_PARAM = 'google_gmail_client_id';
export const GMAIL_CLIENT_SECRET_PARAM = 'google_gmail_client_secret';
export const GMAIL_IAP_ENDPOINT_PARAM = 'mail.server.gmail.iap.endpoint';
export const DATABASE_UUID_PARAM = 'database.uuid';

/** CSRF scope of _get_gmail_csrf_token (google_gmail_mixin.py:274). */
export const GMAIL_CSRF_SCOPE = 'google_gmail_oauth';

/** Gmail server endpoints (ir_mail_server.py:38-40; fetchmail_server.py:31-34). */
export const GMAIL_SMTP_HOST = 'smtp.gmail.com';
export const GMAIL_SMTP_PORT = 587;
export const GMAIL_IMAP_HOST = 'imap.gmail.com';
export const GMAIL_IMAP_PORT = 993;

/** UserError texts shared by the HTTP paths (google_gmail_mixin.py:117, 198, 223). */
export const GMAIL_IAP_CONTACT_ERROR =
  'Oops, we could not authenticate you. Please try again later.';
export const GMAIL_TOKEN_FETCH_ERROR = 'An error occurred when fetching the access token.';
