// Pure ports of the website_profile email-validation banner decisions.
// Source: odoo-old/addons/website_profile (pinned 67611077d3ee):
// - views/website_profile.xml email_validation_banner :555-581
// - controllers/main.py send_validation_email          :315-320

export type EmailValidationBanner =
  | 'no-email'
  | 'send-validation-email'
  | 'validation-email-sent'
  | 'validation-email-done';

export interface EmailValidationBannerInput {
  readonly isPublicUser: boolean;
  readonly userEmail?: string | null;
  readonly validationEmailSent: boolean;
  readonly validationEmailDone: boolean;
  readonly karma: number;
}

/**
 * The banners of email_validation_banner (views/website_profile.xml:561-580).
 * The first three are an if/elif chain: no email (non-public), then unverified
 * (not sent, non-public, karma 0), then sent but not done. The done banner is
 * a separate if, so a done-but-not-sent unverified user gets both the send and
 * the done banner, exactly like the template.
 */
export function emailValidationBanners(input: EmailValidationBannerInput): EmailValidationBanner[] {
  const banners: EmailValidationBanner[] = [];
  if (!input.isPublicUser && !input.userEmail) {
    banners.push('no-email');
  } else if (!input.validationEmailSent && !input.isPublicUser && input.karma === 0) {
    banners.push('send-validation-email');
  } else if (input.validationEmailSent && !input.validationEmailDone) {
    banners.push('validation-email-sent');
  }
  if (input.validationEmailDone) {
    banners.push('validation-email-done');
  }
  return banners;
}

export interface ValidationAlertClasses {
  readonly sendAlertClasses: string;
  readonly doneAlertClasses: string;
}

/**
 * The class defaults of email_validation_banner
 * (views/website_profile.xml:556-557): a falsy provided class falls back to
 * the danger/success alert strings.
 */
export function validationAlertClasses(
  input: {
    readonly sendAlertClasses?: string | null;
    readonly doneAlertClasses?: string | null;
  } = {},
): ValidationAlertClasses {
  return {
    sendAlertClasses: input.sendAlertClasses || 'alert alert-danger alert-dismissible',
    doneAlertClasses: input.doneAlertClasses || 'alert alert-success alert-dismissible',
  };
}

/** The account redirect of the banner (views/website_profile.xml:558). */
export function myAccountRedirect(redirectUrl: string): string {
  return `/my/account?redirect=${redirectUrl}`;
}

/**
 * send_validation_email (controllers/main.py:315-320): the user's validation
 * email is sent only when the current uid is not the website's public user;
 * the session flag is set to True either way. The mail and session write are
 * outside this package.
 */
export function shouldSendValidationEmail(input: {
  readonly currentUserId: number;
  readonly websiteUserId: number;
}): boolean {
  return input.currentUserId !== input.websiteUserId;
}
