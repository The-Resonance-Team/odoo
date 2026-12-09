import { describe, expect, test } from 'bun:test';
import {
  checkSlideCertificationPreview,
  checkSlideChannelProductId,
  checkSlideSurveyId,
} from '@odoo/addon-slides';

// Odoo 20 source: website_sale_slides/models/slide_channel.py:25
// (_product_id_check), website_slides_survey/models/slide_slide.py:60
// (_check_survey_id) and :64 (_check_certification_preview).
// PostgreSQL accepts a CHECK that evaluates to TRUE or NULL, so every rule
// also covers the NULL operands, not only the ordinary rows.

describe('checkSlideChannelProductId', () => {
  test('a payment channel without a product is rejected', () => {
    expect(checkSlideChannelProductId({ enroll: 'payment', productId: null })).toEqual({
      constraint: 'slide_channel._product_id_check',
      message: 'Product is required for on payment channels.',
    });
  });

  test('a payment channel with a product passes', () => {
    expect(checkSlideChannelProductId({ enroll: 'payment', productId: 7n })).toBeNull();
    expect(checkSlideChannelProductId({ enroll: 'payment', productId: 0 })).toBeNull();
  });

  test('other enroll policies may have no product', () => {
    expect(checkSlideChannelProductId({ enroll: 'invite', productId: null })).toBeNull();
    expect(checkSlideChannelProductId({ enroll: 'public', productId: null })).toBeNull();
    expect(checkSlideChannelProductId({ enroll: '', productId: null })).toBeNull();
  });

  test('a NULL enroll passes, because the SQL check is then NULL', () => {
    expect(checkSlideChannelProductId({ enroll: null, productId: null })).toBeNull();
    expect(checkSlideChannelProductId({ productId: null })).toBeNull();
  });
});

describe('checkSlideSurveyId', () => {
  test('a certification slide without a survey is rejected', () => {
    expect(checkSlideSurveyId({ slideCategory: 'certification', surveyId: null })).toEqual({
      constraint: 'slide_slide._check_survey_id',
      message: "A slide of type 'certification' requires a certification.",
    });
  });

  test('a certification slide with a survey passes', () => {
    expect(checkSlideSurveyId({ slideCategory: 'certification', surveyId: 3n })).toBeNull();
  });

  test('other slide categories may have no survey', () => {
    for (const slideCategory of ['video', 'article', 'quiz', 'infographic', '']) {
      expect(checkSlideSurveyId({ slideCategory, surveyId: null })).toBeNull();
    }
  });

  test('a NULL slide category passes, because the SQL check is then NULL', () => {
    expect(checkSlideSurveyId({ slideCategory: null, surveyId: null })).toBeNull();
    expect(checkSlideSurveyId({ surveyId: null })).toBeNull();
  });
});

describe('checkSlideCertificationPreview', () => {
  test('a previewable certification slide is rejected', () => {
    expect(
      checkSlideCertificationPreview({ slideCategory: 'certification', isPreview: true }),
    ).toEqual({
      constraint: 'slide_slide._check_certification_preview',
      message: 'A slide of type certification cannot be previewed.',
    });
  });

  test('a certification slide that is not a preview passes', () => {
    expect(
      checkSlideCertificationPreview({ slideCategory: 'certification', isPreview: false }),
    ).toBeNull();
  });

  test('a NULL is_preview passes, because is_preview = False is then NULL', () => {
    expect(
      checkSlideCertificationPreview({ slideCategory: 'certification', isPreview: null }),
    ).toBeNull();
    expect(checkSlideCertificationPreview({ slideCategory: 'certification' })).toBeNull();
  });

  test('other slide categories may be previews', () => {
    for (const slideCategory of ['video', 'article', 'quiz', 'infographic', '']) {
      expect(checkSlideCertificationPreview({ slideCategory, isPreview: true })).toBeNull();
    }
  });

  test('a NULL slide category passes, because the SQL check is then NULL', () => {
    expect(checkSlideCertificationPreview({ slideCategory: null, isPreview: true })).toBeNull();
  });
});
