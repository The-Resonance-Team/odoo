import { describe, expect, test } from 'bun:test';

import {
  computeCertificationSlideName,
  computeIsPreview,
  computeMarkCompleteActions,
  computeSlideIconClass,
  computeSlideType,
  selectSlidesToCertify,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_slides_survey/models/slide_slide.py
//   _compute_name :69-73, _compute_mark_complete_actions :75-79,
//   _compute_is_preview :81-85, _compute_slide_icon_class :87-91,
//   _compute_slide_type :93-98, create :100-106.
// The base computes are odoo-old/addons/website_slides/models/slide_slide.py
//   :222-236, :337-352, :354-381.

describe('computeCertificationSlideName (_compute_name, :69-73)', () => {
  test('an existing name is kept', () => {
    expect(computeCertificationSlideName({ name: 'Slide', surveyTitle: 'Survey' })).toBe('Slide');
  });

  test('an unnamed slide takes the survey title', () => {
    expect(computeCertificationSlideName({ name: null, surveyTitle: 'Survey' })).toBe('Survey');
    expect(computeCertificationSlideName({ name: '', surveyTitle: 'Survey' })).toBe('Survey');
  });

  test('no name and no survey leaves the name empty', () => {
    expect(computeCertificationSlideName({ name: null, surveyTitle: null })).toBe('');
  });
});

describe('computeMarkCompleteActions (:75-79 over :222-236)', () => {
  const member = {
    websitePublished: true,
    isMember: true,
    hasQuestions: false,
  };

  test('a certification slide is never markable by hand', () => {
    expect(computeMarkCompleteActions({ ...member, slideCategory: 'certification' })).toEqual({
      canSelfMarkUncompleted: false,
      canSelfMarkCompleted: false,
    });
  });

  test('a published member slide is markable in both directions', () => {
    expect(computeMarkCompleteActions({ ...member, slideCategory: 'article' })).toEqual({
      canSelfMarkUncompleted: true,
      canSelfMarkCompleted: true,
    });
  });

  test('a quiz can be unmarked but not marked', () => {
    expect(computeMarkCompleteActions({ ...member, slideCategory: 'quiz' })).toEqual({
      canSelfMarkUncompleted: true,
      canSelfMarkCompleted: false,
    });
  });

  test('questions block the manual completion', () => {
    expect(
      computeMarkCompleteActions({ ...member, slideCategory: 'article', hasQuestions: true }),
    ).toEqual({ canSelfMarkUncompleted: true, canSelfMarkCompleted: false });
  });

  test('a non-member or unpublished slide is not markable', () => {
    for (const values of [
      { ...member, isMember: false, slideCategory: 'article' },
      { ...member, websitePublished: false, slideCategory: 'article' },
    ]) {
      expect(computeMarkCompleteActions(values)).toEqual({
        canSelfMarkUncompleted: false,
        canSelfMarkCompleted: false,
      });
    }
  });
});

describe('computeIsPreview (:81-85)', () => {
  test('a certification slide is never a preview', () => {
    expect(computeIsPreview({ slideCategory: 'certification', isPreview: true })).toBe(false);
  });

  test('a non-certification preview stays true', () => {
    expect(computeIsPreview({ slideCategory: 'article', isPreview: true })).toBe(true);
  });

  test('a false preview stays false', () => {
    expect(computeIsPreview({ slideCategory: 'article', isPreview: false })).toBe(false);
  });
});

describe('computeSlideIconClass (:87-91 over :337-352)', () => {
  test('a certification uses the trophy', () => {
    expect(computeSlideIconClass('certification')).toBe('trophy');
  });

  test('the base map decides the other types', () => {
    expect(computeSlideIconClass('quiz')).toBe('help_outline');
    expect(computeSlideIconClass('pdf')).toBe('picture_as_pdf');
    expect(computeSlideIconClass('vimeo_video')).toBe('oi_vimeo');
  });

  test('an unknown or empty type falls back to description', () => {
    expect(computeSlideIconClass('unknown')).toBe('description');
    expect(computeSlideIconClass(null)).toBe('description');
  });
});

describe('computeSlideType (:93-98 over :354-381)', () => {
  const base = { sourceType: null, videoSourceType: null, slideType: null };

  test('a certification category always wins', () => {
    expect(computeSlideType({ ...base, slideCategory: 'certification' })).toBe('certification');
  });

  test('a local document is a pdf', () => {
    expect(computeSlideType({ ...base, slideCategory: 'document', sourceType: 'local_file' })).toBe(
      'pdf',
    );
  });

  test('an external document keeps an allowed type and clears the others', () => {
    expect(computeSlideType({ ...base, slideCategory: 'document', slideType: 'sheet' })).toBe(
      'sheet',
    );
    expect(computeSlideType({ ...base, slideCategory: 'document', slideType: 'image' })).toBeNull();
    expect(computeSlideType({ ...base, slideCategory: 'document' })).toBeNull();
  });

  test('the media categories map to their type', () => {
    expect(computeSlideType({ ...base, slideCategory: 'infographic' })).toBe('image');
    expect(computeSlideType({ ...base, slideCategory: 'article' })).toBe('article');
    expect(computeSlideType({ ...base, slideCategory: 'quiz' })).toBe('quiz');
    expect(computeSlideType({ ...base, slideCategory: 'video', videoSourceType: 'youtube' })).toBe(
      'youtube_video',
    );
    expect(
      computeSlideType({ ...base, slideCategory: 'video', videoSourceType: 'google_drive' }),
    ).toBe('google_drive_video');
    expect(computeSlideType({ ...base, slideCategory: 'video', videoSourceType: 'vimeo' })).toBe(
      'vimeo_video',
    );
    expect(computeSlideType({ ...base, slideCategory: 'video' })).toBeNull();
  });
});

describe('selectSlidesToCertify (create, :100-106)', () => {
  test('only the created slides with a survey become certifications', () => {
    expect(
      selectSlidesToCertify([
        { id: 1n, surveyId: 10n },
        { id: 2n, surveyId: null },
        { id: 3n, surveyId: 11n },
      ]),
    ).toEqual([1n, 3n]);
  });
});
