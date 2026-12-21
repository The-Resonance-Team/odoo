import { describe, expect, test } from 'bun:test';

import {
  completionTimeForPdfPages,
  googleDriveDocumentId,
  isPdfContent,
  slideIconClass,
  slideType,
  videoSourceType,
  vimeoVideoId,
  youtubeVideoId,
} from '../index';

// Odoo 20 source: website_slides/models/slide_slide.py:35-37,338-383,
// 443-499,1308-1319. Odoo cases: website_slides/tests/test_slide_slide.py
// (TestVideoFromURL) and test_statistics.py.

describe('videoSourceType and ids (:443-499)', () => {
  const youtubeUrls: Record<string, string[]> = {
    W0JQcpGLSFw: [
      'https://youtu.be/W0JQcpGLSFw',
      'https://www.youtube.com/watch?v=W0JQcpGLSFw',
      'https://www.youtube.com/watch?v=W0JQcpGLSFw&list=PL1-aSABtP6ACZuppkBqXFgzpNb2nVctZx',
      'https://www.youtube.com/live/W0JQcpGLSFw?feature=shared',
      'https://youtube.com/shorts/W0JQcpGLSFw?si=N9xYS2w3f1BWuhU9',
    ],
    'vmhB-pt7EfA': [
      'https://youtu.be/vmhB-pt7EfA',
      'https://www.youtube.com/watch?feature=youtu.be&v=vmhB-pt7EfA',
      'https://www.youtube.com/watch?v=vmhB-pt7EfA&list=x&index=7',
    ],
    hlhLv0GN1hA: [
      'https://www.youtube.com/v/hlhLv0GN1hA',
      'https://www.youtube.com/embed/hlhLv0GN1hA',
      'https://www.youtube-nocookie.com/embed/hlhLv0GN1hA',
      'https://m.youtube.com/watch?v=hlhLv0GN1hA',
    ],
  };

  test('every YouTube URL shape is detected with its id', () => {
    for (const [youtubeId, urls] of Object.entries(youtubeUrls)) {
      for (const url of urls) {
        const source = videoSourceType(url);
        expect(source).toBe('youtube');
        expect(youtubeVideoId({ videoUrl: url, videoSourceType: source })).toBe(youtubeId);
      }
    }
  });

  test('Google Drive URLs are detected with their file id', () => {
    const googleDriveId = '1qU5nHVNbz_r84P_IS5kDzoCuC1h5ZAZR';
    for (const url of [
      `https://drive.google.com/file/d/${googleDriveId}/view?usp=sharing`,
      `https://drive.google.com/file/d/${googleDriveId}`,
    ]) {
      const source = videoSourceType(url);
      expect(source).toBe('google_drive');
      expect(googleDriveDocumentId(url)).toBe(googleDriveId);
    }
  });

  test('Vimeo URLs keep the token of restricted videos', () => {
    const cases: Record<string, string[]> = {
      '545859999': ['https://vimeo.com/545859999', 'https://vimeo.com/545859999?autoplay=1'],
      '551979139': [
        'https://vimeo.com/channels/staffpicks/551979139',
        'https://vimeo.com/channels/staffpicks/551979139?autoplay=1',
      ],
      '545859999/94dd03ddb0': [
        'https://vimeo.com/545859999/94dd03ddb0',
        'https://vimeo.com/545859999/94dd03ddb0?autoplay=1',
      ],
    };
    for (const [vimeoId, urls] of Object.entries(cases)) {
      for (const url of urls) {
        const source = videoSourceType(url);
        expect(source).toBe('vimeo');
        expect(vimeoVideoId({ videoUrl: url, videoSourceType: source })).toBe(vimeoId);
      }
    }
  });

  test('an unknown URL has no source and no id', () => {
    expect(videoSourceType('https://example.com/video')).toBeNull();
    expect(videoSourceType(null)).toBeNull();
    expect(youtubeVideoId({ videoUrl: 'https://example.com', videoSourceType: null })).toBeNull();
    expect(vimeoVideoId({ videoUrl: 'https://example.com', videoSourceType: 'vimeo' })).toBeNull();
  });
});

describe('slideType (:355-383)', () => {
  const base = {
    slideCategory: 'document',
    sourceType: 'local_file',
    videoSourceType: null,
    currentSlideType: null,
  } as const;

  test('a local document is a PDF', () => {
    expect(slideType(base)).toBe('pdf');
  });

  test('an external document keeps a detected office type', () => {
    expect(slideType({ ...base, sourceType: 'external', currentSlideType: 'sheet' })).toBe('sheet');
    expect(slideType({ ...base, sourceType: 'external', currentSlideType: 'image' })).toBeNull();
  });

  test('other categories map directly', () => {
    expect(slideType({ ...base, slideCategory: 'infographic' })).toBe('image');
    expect(slideType({ ...base, slideCategory: 'article' })).toBe('article');
    expect(slideType({ ...base, slideCategory: 'quiz' })).toBe('quiz');
  });

  test('videos follow their source', () => {
    expect(slideType({ ...base, slideCategory: 'video', videoSourceType: 'youtube' })).toBe(
      'youtube_video',
    );
    expect(slideType({ ...base, slideCategory: 'video', videoSourceType: 'google_drive' })).toBe(
      'google_drive_video',
    );
    expect(slideType({ ...base, slideCategory: 'video', videoSourceType: 'vimeo' })).toBe(
      'vimeo_video',
    );
    expect(slideType({ ...base, slideCategory: 'video', videoSourceType: null })).toBeNull();
  });
});

describe('slideIconClass (:338-353)', () => {
  test('each type has its icon and unknown falls back', () => {
    expect(slideIconClass('youtube_video')).toBe('oi_youtube-play');
    expect(slideIconClass('pdf')).toBe('picture_as_pdf');
    expect(slideIconClass('vimeo_video')).toBe('oi_vimeo');
    expect(slideIconClass(null)).toBe('description');
  });
});

describe('PDF completion (:1308-1319)', () => {
  test('the header identifies a PDF', () => {
    expect(isPdfContent('%PDF-1.7\n...')).toBe(true);
    expect(isPdfContent('not a pdf')).toBe(false);
  });

  test('five minutes per page, in hours', () => {
    expect(completionTimeForPdfPages(12)).toBe(1);
    expect(completionTimeForPdfPages(6)).toBe(0.5);
  });
});
