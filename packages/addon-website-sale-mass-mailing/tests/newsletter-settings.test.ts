import { describe, expect, test } from 'bun:test';

import {
  computeIsNewsletterEnabled,
  NEWSLETTER_FORM_FIELD,
  NEWSLETTER_VIEW_XMLID,
  planNewsletterViewActivation,
  shouldShowCheckoutNewsletterCheckbox,
} from '../index';

// Odoo source: odoo-old/addons/website_sale_mass_mailing/
//   models/res_config_settings.py:16-26, :30-36
//   views/templates.xml:5-21
// Odoo test: tests/test_res_config_settings.py:38-59
//   (test_newsletter_enabled_per_website: per-website activation of the
//   website_sale_mass_mailing.newsletter view).

describe('constants', () => {
  test('the view xmlid and checkout form field match Odoo', () => {
    expect(NEWSLETTER_VIEW_XMLID).toBe('website_sale_mass_mailing.newsletter');
    expect(NEWSLETTER_FORM_FIELD).toBe('newsletter');
  });
});

describe('computeIsNewsletterEnabled (_compute_is_newsletter_enabled, :16-26)', () => {
  test('reads the newsletter view xmlid and stores its active flag', () => {
    const seen: string[] = [];
    expect(
      computeIsNewsletterEnabled((xmlid) => {
        seen.push(xmlid);
        return true;
      }),
    ).toBe(true);
    expect(seen).toEqual(['website_sale_mass_mailing.newsletter']);
  });

  test('false when the view is inactive', () => {
    expect(computeIsNewsletterEnabled(() => false)).toBe(false);
  });
});

describe('planNewsletterViewActivation (set_values, :30-36)', () => {
  test('activates the newsletter view when enabled for a website', () => {
    // test_res_config_settings.py:45-51, site one enabled from False.
    expect(planNewsletterViewActivation(1, false, true)).toEqual({ active: true });
  });

  test('deactivates the newsletter view when disabled for a website', () => {
    expect(planNewsletterViewActivation(1, true, false)).toEqual({ active: false });
  });

  test('no write when the view already matches the setting', () => {
    expect(planNewsletterViewActivation(1, false, false)).toBeNull();
    expect(planNewsletterViewActivation(1, true, true)).toBeNull();
  });

  test('no write without a selected website', () => {
    expect(planNewsletterViewActivation(null, false, true)).toBeNull();
    expect(planNewsletterViewActivation(undefined, true, false)).toBeNull();
    expect(planNewsletterViewActivation(0, false, true)).toBeNull();
  });

  test('each website is decided independently (test_newsletter_enabled_per_website)', () => {
    // test_res_config_settings.py:38-59: site one and site two start disabled;
    // enabling site one leaves site two disabled; enabling site two activates
    // site two's view.
    const viewActive = new Map<number, boolean>([
      [1, false],
      [2, false],
    ]);
    const apply = (websiteId: number, enabled: boolean): boolean | null => {
      const plan = planNewsletterViewActivation(
        websiteId,
        viewActive.get(websiteId) ?? false,
        enabled,
      );
      if (plan) {
        viewActive.set(websiteId, plan.active);
      }
      return plan?.active ?? null;
    };

    expect(apply(1, true)).toBe(true);
    expect(viewActive.get(1)).toBe(true);
    expect(viewActive.get(2)).toBe(false);
    expect(apply(2, true)).toBe(true);
    expect(viewActive.get(1)).toBe(true);
    expect(viewActive.get(2)).toBe(true);
    expect(apply(1, true)).toBeNull();
  });
});

describe('shouldShowCheckoutNewsletterCheckbox (views/templates.xml:11)', () => {
  test('shown only when the view is active and the cart is anonymous', () => {
    expect(shouldShowCheckoutNewsletterCheckbox(true, true)).toBe(true);
    expect(shouldShowCheckoutNewsletterCheckbox(true, false)).toBe(false);
    expect(shouldShowCheckoutNewsletterCheckbox(false, true)).toBe(false);
    expect(shouldShowCheckoutNewsletterCheckbox(false, false)).toBe(false);
  });
});
