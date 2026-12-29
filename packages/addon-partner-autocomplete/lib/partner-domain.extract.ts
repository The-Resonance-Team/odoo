import { MAIL_PROVIDERS } from './partner-domain';

export function emailDomainExtract(email: unknown): string | false {
  if (!email) return false;
  const raw = String(email).trim();
  const m = raw.match(/<([^>]+)>/);
  const addr = (m ? m[1] : raw).trim();
  if (addr.includes(',')) return false;
  const at = addr.lastIndexOf('@');
  if (at <= 0) return false;
  const local = addr.slice(0, at).trim();
  const domain = addr.slice(at + 1).trim();
  if (!local || !domain || !domain.includes('.')) return false;
  try {
    return domain.toLowerCase();
  } catch {
    return false;
  }
}

export function urlDomainExtract(url: unknown): string | false {
  if (!url) return false;
  let hostname: string | null = null;
  try {
    const u = new URL(String(url));
    hostname = u.hostname || null;
  } catch {
    return false;
  }
  if (!hostname || !hostname.includes('.')) return false;
  const parts = hostname.split('.');
  if (parts.length < 2) return false;
  return parts.slice(-2).join('.');
}

export interface PartnerDomainInput {
  email?: unknown;
  website?: unknown;
  mailProviders?: ReadonlySet<string> | Iterable<string>;
}

export function getPartnerDomain(
  emailOrInput?: unknown,
  website?: unknown,
  mailProviders: ReadonlySet<string> | Iterable<string> = MAIL_PROVIDERS,
): string | false {
  let email: unknown;
  let site: unknown = website;
  let providers: ReadonlySet<string> | Iterable<string> = mailProviders;
  if (emailOrInput && typeof emailOrInput === 'object' && !Array.isArray(emailOrInput)) {
    const o = emailOrInput as Record<string, unknown>;
    email = o.email;
    site = o.website ?? site;
    if (o.mailProviders) providers = o.mailProviders as ReadonlySet<string> | Iterable<string>;
  } else {
    email = emailOrInput;
  }
  const providerSet = providers instanceof Set ? providers : new Set(providers);

  let domain = email ? emailDomainExtract(email) : false;
  if (domain && !providerSet.has(domain)) {
    return domain;
  }
  const wd = site ? urlDomainExtract(site) : false;
  if (!wd || wd === 'localhost' || wd === 'example.com') {
    return false;
  }
  return wd;
}

export const get_partner_domain = getPartnerDomain;
export const extractPartnerDomain = getPartnerDomain;
