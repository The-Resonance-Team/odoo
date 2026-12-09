// Pure ports of the Odoo 20 SQL CHECK constraints that span a slide sidecar
// column and a column of the owner table (ADR 0006). The future slides write
// service calls them on create and update; this package only validates.
//
// Source: odoo-old (Odoo 20) addons/website_sale_slides/models/slide_channel.py
// and addons/website_slides_survey/models/slide_slide.py.
//
// Every predicate keeps SQL three-valued logic: PostgreSQL accepts a CHECK
// that is TRUE or NULL, so a NULL operand never violates a rule. Only a
// definite FALSE is an error.

/** An Odoo constraint, named `<model>.<constraint attribute>`. */
export type SlidesConstraint =
  | 'slide_channel._product_id_check'
  | 'slide_slide._check_survey_id'
  | 'slide_slide._check_certification_preview';

/** A violated constraint with the message Odoo raises. */
export interface SlidesConstraintError {
  readonly constraint: SlidesConstraint;
  readonly message: string;
}

export interface SlideChannelProductCheckValues {
  /** `slide_channel.enroll`; NULL is a stored possibility, as in SQL. */
  readonly enroll?: string | null;
  /** `slide_channel.product_id`, from the `website_sale_slides` sidecar. */
  readonly productId?: bigint | number | null;
}

/**
 * `slide_channel._product_id_check`
 * (`website_sale_slides/models/slide_channel.py:25`):
 * `CHECK(enroll != 'payment' OR product_id IS NOT NULL)`.
 */
export function checkSlideChannelProductId(
  values: SlideChannelProductCheckValues,
): SlidesConstraintError | null {
  // A NULL enroll makes `enroll != 'payment'` NULL; with a NULL product the OR
  // is NULL, which PostgreSQL accepts. Only 'payment' with no product is FALSE.
  if (values.enroll !== 'payment' || values.productId != null) {
    return null;
  }
  return {
    constraint: 'slide_channel._product_id_check',
    message: 'Product is required for on payment channels.',
  };
}

export interface SlideSurveyCheckValues {
  /** `slide_slide.slide_category`. */
  readonly slideCategory?: string | null;
  /** `slide_slide.survey_id`, from the `website_slides_survey` sidecar. */
  readonly surveyId?: bigint | number | null;
}

/**
 * `slide_slide._check_survey_id`
 * (`website_slides_survey/models/slide_slide.py:60`):
 * `CHECK(slide_category != 'certification' OR survey_id IS NOT NULL)`.
 */
export function checkSlideSurveyId(values: SlideSurveyCheckValues): SlidesConstraintError | null {
  if (values.slideCategory !== 'certification' || values.surveyId != null) {
    return null;
  }
  return {
    constraint: 'slide_slide._check_survey_id',
    message: "A slide of type 'certification' requires a certification.",
  };
}

export interface SlideCertificationPreviewCheckValues {
  /** `slide_slide.slide_category`. */
  readonly slideCategory?: string | null;
  /** `slide_slide.is_preview`; NULL passes, since `is_preview = False` is then NULL. */
  readonly isPreview?: boolean | null;
}

/**
 * `slide_slide._check_certification_preview`
 * (`website_slides_survey/models/slide_slide.py:64`):
 * `CHECK(slide_category != 'certification' OR is_preview = False)`.
 */
export function checkSlideCertificationPreview(
  values: SlideCertificationPreviewCheckValues,
): SlidesConstraintError | null {
  // `is_preview = False` is TRUE for false and NULL for NULL; only true is FALSE.
  if (values.slideCategory !== 'certification' || values.isPreview !== true) {
    return null;
  }
  return {
    constraint: 'slide_slide._check_certification_preview',
    message: 'A slide of type certification cannot be previewed.',
  };
}
