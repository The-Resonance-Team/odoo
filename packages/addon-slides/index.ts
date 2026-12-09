// Public entry point: pure validators for the Odoo 20 cross-table CHECK
// constraints of the slides addons. Implementation lives in lib/ and is
// private (packages/README.md).

export type {
  SlideCertificationPreviewCheckValues,
  SlideChannelProductCheckValues,
  SlideSurveyCheckValues,
  SlidesConstraint,
  SlidesConstraintError,
} from './lib/constraints';
export {
  checkSlideCertificationPreview,
  checkSlideChannelProductId,
  checkSlideSurveyId,
} from './lib/constraints';
