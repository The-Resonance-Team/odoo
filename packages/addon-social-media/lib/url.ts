// Pure port of the website social media option plugin helpers
// (addons/website/static/src/builder/plugins/options/social_media_option_plugin.js):
// socialMediaInfo, getAssociatedSocialMedia and addHttpsIfNeeded. DOM and
// service concerns stay with the caller.
//
// Source: odoo-old/addons/website/static/src/builder/plugins/options/social_media_option_plugin.js.

export interface SocialMediaInfo {
  readonly recorded?: boolean;
  readonly label: string;
  readonly iconDataIcon: string;
  readonly extraHostnameRegex?: RegExp;
}

export const SOCIAL_MEDIA_INFO: Readonly<Record<string, SocialMediaInfo>> = {
  facebook: {
    recorded: true,
    label: 'Facebook',
    iconDataIcon: 'oi_facebook',
    extraHostnameRegex: /(^|\.)fb\.(com|me)$/,
  },
  twitter: {
    recorded: true,
    label: 'X',
    iconDataIcon: 'oi_x',
    extraHostnameRegex: /(^|\.)x\.com$/,
  },
  linkedin: { recorded: true, label: 'LinkedIn', iconDataIcon: 'oi_linkedin' },
  youtube: {
    recorded: true,
    label: 'YouTube',
    iconDataIcon: 'oi_youtube-play',
    extraHostnameRegex: /(^|\.)youtu\.be$/,
  },
  instagram: {
    recorded: true,
    label: 'Instagram',
    iconDataIcon: 'oi_instagram',
    extraHostnameRegex: /(^|\.)instagr\.(am|com)$/,
  },
  github: { recorded: true, label: 'GitHub', iconDataIcon: 'oi_github' },
  tiktok: { recorded: true, label: 'TikTok', iconDataIcon: 'oi_tiktok' },
  discord: { recorded: true, label: 'Discord', iconDataIcon: 'oi_discord' },
  'google-play': {
    label: 'Google Play',
    iconDataIcon: 'oi_google-play',
    extraHostnameRegex: /(^|\.)play\.google\.com$/,
  },
  google: { label: 'Google', iconDataIcon: 'oi_google' },
  whatsapp: { label: 'Whatsapp', iconDataIcon: 'oi_whatsapp', extraHostnameRegex: /(^|\.)wa\.me$/ },
  pinterest: { label: 'Pinterest', iconDataIcon: 'oi_pinterest-p' },
  kickstarter: { label: 'Kickstarter', iconDataIcon: 'oi_kickstarter' },
  strava: { label: 'Strava', iconDataIcon: 'oi_strava' },
  bluesky: {
    label: 'Bluesky',
    iconDataIcon: 'oi_bluesky',
    extraHostnameRegex: /(^|\.)bsky\.(app|social)$/,
  },
  threads: { label: 'Threads', iconDataIcon: 'oi_threads' },
  paypal: { label: 'Paypal', iconDataIcon: 'oi_paypal' },
};

export const socialMediaInfo = SOCIAL_MEDIA_INFO;

export function addHttpsIfNeeded(link: string): string {
  if (link && !/^(([a-zA-Z]+):|\/)/.test(link)) {
    return `https://${link}`;
  }
  return link;
}

export interface AssociatedSocialMedia {
  readonly name?: string;
  readonly media?: SocialMediaInfo;
}

export function getAssociatedSocialMedia(link: string): AssociatedSocialMedia {
  try {
    const url = new URL(addHttpsIfNeeded(link));
    if (url.protocol && !url.protocol.startsWith('http')) {
      return {};
    }
    const hostname = url.hostname;
    for (const [name, media] of Object.entries(SOCIAL_MEDIA_INFO)) {
      if (media.extraHostnameRegex?.test(hostname)) {
        return { name, media };
      }
    }
    const name = hostname
      .replace(/\.co\.uk$/, '.co')
      .split('.')
      .slice(-2)[0];
    return { name, media: SOCIAL_MEDIA_INFO[name] };
  } catch {
    return {};
  }
}

export function extractSocialMediaName(
  classNameSource: string | readonly string[],
): string | undefined {
  const classes = Array.isArray(classNameSource)
    ? classNameSource
    : String(classNameSource).split(/\s+/);
  return classes.find((c) => c.startsWith('s_social_media_'))?.replace('s_social_media_', '');
}

export function removeSocialMediaClasses(
  classList: { remove: (name: string) => void } & Iterable<string>,
): void {
  for (const c of [...classList]) {
    if (c.startsWith('s_social_media_')) {
      classList.remove(c);
    }
  }
}

export const DEFAULT_ARIA_LABEL = 'Other social network';
