// Public entry point: pure metadata extracted from Odoo 20 mass_mailing_themes.
// Implementation lives in lib/ and is private (packages/README.md). This addon
// is template/asset-only in Odoo (no models, controllers, computes, constraints
// or tests); QWeb templates, attachments, images and translations are out of
// scope. docs/diff/mass_mailing_themes.md records the mapping and gaps.

export type {
  MassMailingThemeAttachmentXmlId,
  MassMailingThemeTemplateId,
  MassMailingThemesManifest,
} from './lib/themes';

export {
  MASS_MAILING_THEME_ATTACHMENT_XML_IDS,
  MASS_MAILING_THEME_TEMPLATE_IDS,
  MASS_MAILING_THEMES_DESIGNER_TEMPLATE_ID,
  MASS_MAILING_THEMES_INHERIT_ID,
  MASS_MAILING_THEMES_MANIFEST,
} from './lib/themes';
