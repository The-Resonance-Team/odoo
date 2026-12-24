// Pure port of Odoo 20 partner_autocomplete res.partner._get_partner_domain
// and the mail-provider set from iap.tools.

export const MAIL_PROVIDERS: ReadonlySet<string> = new Set<string>([
  'gmail.com',
  'hotmail.com',
  'yahoo.com',
  'qq.com',
  'outlook.com',
  '163.com',
  'yahoo.fr',
  'live.com',
  'hotmail.fr',
  'icloud.com',
  '126.com',
  'me.com',
  'free.fr',
  'ymail.com',
  'msn.com',
  'mail.com',
  'orange.fr',
  'aol.com',
  'wanadoo.fr',
  'live.fr',
  'mail.ru',
  'yahoo.co.in',
  'rediffmail.com',
  'hku.hk',
  'googlemail.com',
  'gmx.de',
  'sina.com',
  'skynet.be',
  'laposte.net',
  'yahoo.co.uk',
  'yahoo.co.id',
  'web.de',
  'gmail.com ',
  'outlook.fr',
  'telenet.be',
  'yahoo.es',
  'naver.com',
  'hotmail.co.uk',
  'gmai.com',
  'foxmail.com',
  'hku.hku',
  'bluewin.ch',
  'sfr.fr',
  'libero.it',
  'mac.com',
  'rocketmail.com',
  'protonmail.com',
  'gmx.com',
  'gamil.com',
  'hotmail.es',
  'gmx.net',
  'comcast.net',
  'yahoo.com.mx',
  'linkedin.com',
  'yahoo.com.br',
  'yahoo.in',
  'yahoo.ca',
  't-online.de',
  '139.com',
  'yandex.ru',
  'yahoo.com.hk',
  'yahoo.de',
  'yeah.net',
  'yandex.com',
  'nwytg.net',
  'neuf.fr',
  'yahoo.com.ar',
  'outlook.es',
  'abv.bg',
  'aliyun.com',
  'yahoo.com.tw',
  'ukr.net',
  'live.nl',
  'wp.pl',
  'hotmail.it',
  'live.com.mx',
  'zoho.com',
  'live.co.uk',
  'sohu.com',
  'twoomail.com',
  'yahoo.com.sg',
  'yahoo.com.vn',
  'windowslive.com',
  'gmail',
  'vols.utk.edu',
  'email.com',
  'tiscali.it',
  'yahoo.it',
  'gmx.ch',
  'trbvm.com',
  'nwytg.com',
  'mvrht.com',
  'nyit.edu',
  'o2.pl',
  'live.cn',
  'gmial.com',
  'seznam.cz',
  'live.be',
  'videotron.ca',
  'gmil.com',
  'live.ca',
  'hotmail.de',
  'sbcglobal.net',
  'connect.hku.hk',
  'yahoo.com.au',
  'att.net',
  'live.in',
  'btinternet.com',
  'gmx.fr',
  'voila.fr',
  'shaw.ca',
  'prodigy.net.mx',
  'vip.qq.com',
  'yahoo.com.ph',
  'bigpond.com',
  '7thcomputing.com',
  'freenet.de',
  'alice.it',
  'esi.dz',
  'bk.ru',
  'mail.odoo.com',
  'gmail.con',
  'fiu.edu',
  'gmal.com',
  'useemlikefun.com',
  'google.com',
  'trbvn.com',
  'yopmail.com',
  'ya.ru',
  'hotmail.co.th',
  'arcor.de',
  'hotmail.ca',
  '21cn.com',
  'live.de',
  'outlook.de',
  'gmailcom',
  'unal.edu.co',
  'tom.com',
  'yahoo.gr',
  'gmx.at',
  'inbox.lv',
  'ziggo.nl',
  'xs4all.nl',
  'sapo.pt',
  'live.com.au',
  'nate.com',
  'online.de',
  'sina.cn',
  'gmail.co',
  'rogers.com',
  'mailinator.com',
  'cox.net',
  'hotmail.be',
  'verizon.net',
  'yahoo.co.jp',
  'usa.com',
  'consultant.com',
  'hotmai.com',
  '189.cn',
  'sky.com',
  'eezee-it.com',
  'opayq.com',
  'maildrop.cc',
  'home.nl',
  'virgilio.it',
  'outlook.be',
  'hanmail.net',
  'uol.com.br',
  'hec.ca',
  'terra.com.br',
  'inbox.ru',
  'tin.it',
  'list.ru',
  'hotmail.com ',
  'safecoms.com',
  'smile.fr',
  'sprintit.fi',
  'uniminuto.edu.co',
  'bol.com.br',
  'bellsouth.net',
  'nirmauni.ac.in',
  'ldc.edu.in',
  'ig.com.br',
  'engineer.com',
  'scarlet.be',
  'inbox.com',
  'gmaill.com',
  'freemail.hu',
  'live.it',
  'blackwaretech.com',
  'byom.de',
  'dispostable.com',
  'dayrep.com',
  'aim.com',
  'prixgen.com',
  'gmail.om',
  'asterisk-tech.mn',
  'in.com',
  'aliceadsl.fr',
  'lycos.com',
  'topnet.tn',
  'teleworm.us',
  'kedgebs.com',
  'supinfo.com',
  'posteo.de',
  'yahoo.com ',
  'op.pl',
  'gmail.fr',
  'grr.la',
  'oci.fr',
  'aselcis.com',
  'optusnet.com.au',
  'mailcatch.com',
  'rambler.ru',
  'protonmail.ch',
  'prisme.ch',
  'bbox.fr',
  'orbitalu.com',
  'netcourrier.com',
  'iinet.net.au',
  'cegetel.net',
  'proton.me',
  'dbmail.com',
  'club-internet.fr',
  'outlook.jp',
  'eim.ae',
  'pm.me',
  'ik.me',
  'etik.com',
  'ikmail.com',
  'example.com',
]);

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
    if (o.mailProviders) providers = o.mailProviders as any;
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
