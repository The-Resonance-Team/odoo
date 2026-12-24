// Pure ports of Odoo 20 mass_mailing_sms sms.sms decisions.
// Source: addons/mass_mailing_sms/models/sms_sms.py

/** From odoo.tools.mail.TEXT_URL_REGEX (used by the SMS widget and model). */
export const TEXT_URL_REGEX =
  /https?:\/\/([\w@:%+&~#=\/-]|[.,][^\s](?!$))+(?:\?(?:[^\s.,]|[.,][^\s](?!$))+)?/g;

export interface SmsLinkUpdateInput {
  readonly id: number;
  readonly body: string | null;
  readonly hasMailing: boolean;
  readonly baseUrl: string;
}

/**
 * `_update_body_short_links` (sms_sms.py:18-34): for mailed SMS, append
 * `/s/<sms_id>` to shortened tracker links (`/r/...`) so clicks can be
 * attributed to the SMS. Returns the updated body (or original when unchanged).
 */
export function updateBodyShortLinks(input: SmsLinkUpdateInput): string | null {
  if (!input.hasMailing || !input.body) {
    return input.body;
  }
  let body = input.body;
  const matches = body.match(TEXT_URL_REGEX) ?? [];
  const seen = new Set<string>();
  const prefix = `${input.baseUrl.replace(/\/$/, '')}/r/`;
  for (const url of matches) {
    if (seen.has(url)) {
      continue;
    }
    seen.add(url);
    if (url.startsWith(prefix)) {
      body = body.split(url).join(`${url}/s/${input.id}`);
    }
  }
  return body;
}
