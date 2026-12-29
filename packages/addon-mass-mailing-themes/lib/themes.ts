// Pure metadata extracted from Odoo 20 mass_mailing_themes addon.
// Sources:
//   odoo-old/addons/mass_mailing_themes/__manifest__.py
//   odoo-old/addons/mass_mailing_themes/views/mass_mailing_themes_templates.xml
//   odoo-old/addons/mass_mailing_themes/data/ir_attachment_data.xml
// This addon is template/asset-only: no Python models, controllers, computes,
// constraints or tests exist in the source. QWeb templates, attachments and
// translations are out of scope; only manifest and declarative identifiers are
// ported here as plain values.

export interface MassMailingThemesManifest {
  readonly name: string;
  readonly summary: string;
  readonly version: string;
  readonly sequence: number;
  readonly website: string;
  readonly category: string;
  readonly depends: readonly string[];
  readonly data: readonly string[];
  readonly autoInstall: boolean;
  readonly author: string;
  readonly license: string;
}

/** __manifest__.py */
export const MASS_MAILING_THEMES_MANIFEST: MassMailingThemesManifest = {
  name: 'Mass Mailing Themes',
  summary: 'Design gorgeous mails',
  version: '1.2',
  sequence: 110,
  website: 'https://www.odoo.com/app/email-marketing',
  category: 'Marketing/Email Marketing',
  depends: ['mass_mailing'],
  data: ['data/ir_attachment_data.xml', 'views/mass_mailing_themes_templates.xml'],
  autoInstall: true,
  author: 'Odoo S.A.',
  license: 'LGPL-3',
};

/**
 * Template ids declared in views/mass_mailing_themes_templates.xml, in source
 * order. Each id is a QWeb theme template registered by the addon (the file
 * also inherits `mass_mailing.email_designer_themes`).
 */
export const MASS_MAILING_THEME_TEMPLATE_IDS = [
  'theme_event_template',
  'theme_blogging_template',
  'theme_coupon_template',
  'theme_magazine_template',
  'theme_bignews_template',
  'theme_promotion_template',
  'theme_coffeebreak_template',
  'theme_newsletter_template',
  'theme_roadshow1_template',
  'theme_roadshow2_template',
  'theme_training_template',
  'theme_catalog_template',
  'theme_terms_update_template',
  'theme_event_updates_template',
] as const;

export type MassMailingThemeTemplateId = (typeof MASS_MAILING_THEME_TEMPLATE_IDS)[number];

/** The view this addon extends to expose its themes in the email designer. */
export const MASS_MAILING_THEMES_INHERIT_ID = 'mass_mailing.email_designer_themes';

/** The template id that injects the theme selector into the designer. */
export const MASS_MAILING_THEMES_DESIGNER_TEMPLATE_ID = 'email_designer_themes';

/**
 * Attachment xml ids declared in data/ir_attachment_data.xml, in source order.
 * The module prefix `mass_mailing_themes.` is omitted (it matches the addon).
 */
export const MASS_MAILING_THEME_ATTACHMENT_XML_IDS = [
  's_tech_default_image',
  's_default_image_block_image',
  's_picture_default_image_2',
  's_company_team_default_image_1',
  's_company_team_default_image_2',
  's_company_team_default_image_3',
  's_company_team_default_image_4',
  's_picture_default_image',
] as const;

export type MassMailingThemeAttachmentXmlId =
  (typeof MASS_MAILING_THEME_ATTACHMENT_XML_IDS)[number];
