import { describe, expect, test } from 'bun:test';

import {
  MASS_MAILING_THEME_ATTACHMENT_XML_IDS,
  MASS_MAILING_THEME_TEMPLATE_IDS,
  MASS_MAILING_THEMES_DESIGNER_TEMPLATE_ID,
  MASS_MAILING_THEMES_INHERIT_ID,
  MASS_MAILING_THEMES_MANIFEST,
} from '../index';

// Odoo 20 source: odoo-old/addons/mass_mailing_themes
//   __manifest__.py                          (no tests exist in this addon)
//   views/mass_mailing_themes_templates.xml  template ids in source order
//   data/ir_attachment_data.xml              attachment xml ids in source order

describe('MASS_MAILING_THEMES_MANIFEST', () => {
  test('matches __manifest__.py declarative metadata', () => {
    expect(MASS_MAILING_THEMES_MANIFEST).toEqual({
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
    });
  });
});

describe('MASS_MAILING_THEME_TEMPLATE_IDS', () => {
  test('lists the 14 theme templates in source order', () => {
    expect(MASS_MAILING_THEME_TEMPLATE_IDS).toEqual([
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
    ]);
  });

  test('contains no duplicates', () => {
    expect(new Set(MASS_MAILING_THEME_TEMPLATE_IDS).size).toBe(
      MASS_MAILING_THEME_TEMPLATE_IDS.length,
    );
  });
});

describe('designer extension', () => {
  test('extends the mass_mailing email designer themes hook', () => {
    // views/mass_mailing_themes_templates.xml:
    // <template id="email_designer_themes" inherit_id="mass_mailing.email_designer_themes">
    expect(MASS_MAILING_THEMES_DESIGNER_TEMPLATE_ID).toBe('email_designer_themes');
    expect(MASS_MAILING_THEMES_INHERIT_ID).toBe('mass_mailing.email_designer_themes');
  });
});

describe('MASS_MAILING_THEME_ATTACHMENT_XML_IDS', () => {
  test('lists the 8 declared attachments in source order', () => {
    expect(MASS_MAILING_THEME_ATTACHMENT_XML_IDS).toEqual([
      's_tech_default_image',
      's_default_image_block_image',
      's_picture_default_image_2',
      's_company_team_default_image_1',
      's_company_team_default_image_2',
      's_company_team_default_image_3',
      's_company_team_default_image_4',
      's_picture_default_image',
    ]);
  });
});
