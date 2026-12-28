import { describe, expect, test } from 'bun:test';
import {
  enrichTrackSuggestionValues,
  nextTrackButtonClass,
  shouldShowQuizOnSuggestion,
  shouldShowTrackQuizButton,
} from '../index';

describe('shouldShowQuizOnSuggestion', () => {
  test('shows quiz when a quiz exists and is not completed', () => {
    // controllers/track_live_quiz.py: res['current_track']['show_quiz'] =
    // bool(track.quiz_id) and not track.is_quiz_completed
    expect(shouldShowQuizOnSuggestion({ hasQuiz: true, isQuizCompleted: false })).toBe(true);
  });

  test('hides quiz when there is no quiz', () => {
    expect(shouldShowQuizOnSuggestion({ hasQuiz: false, isQuizCompleted: false })).toBe(false);
  });

  test('hides quiz when already completed', () => {
    expect(shouldShowQuizOnSuggestion({ hasQuiz: true, isQuizCompleted: true })).toBe(false);
  });
});

describe('enrichTrackSuggestionValues', () => {
  test('adds show_quiz to current_track and preserves base payload', () => {
    const base = {
      currentTrack: { name: 'Talk', websiteImageUrl: '/img.jpg' },
      suggestion: {
        id: 2,
        name: 'Next talk',
        speakerName: 'Ada',
        websiteUrl: '/event/conf/track/next',
      },
    };
    expect(enrichTrackSuggestionValues(base, { hasQuiz: true, isQuizCompleted: false })).toEqual({
      currentTrack: { name: 'Talk', websiteImageUrl: '/img.jpg', showQuiz: true },
      suggestion: base.suggestion,
    });
    expect(enrichTrackSuggestionValues(base, { hasQuiz: true, isQuizCompleted: true })).toEqual({
      currentTrack: { name: 'Talk', websiteImageUrl: '/img.jpg', showQuiz: false },
      suggestion: base.suggestion,
    });
  });
});

describe('shouldShowTrackQuizButton', () => {
  const base = {
    hasQuiz: true,
    isQuizCompleted: false,
    isTrackUpcoming: false,
    isTrackLive: false,
    isYoutubeReplay: false,
    youtubeVideoId: 'abc12345678',
  };

  test('shows the quiz button for a normal eligible track', () => {
    // views/event_track_templates_page.xml: track.quiz_id and not
    // track.is_quiz_completed and not track.is_track_upcoming and
    // (not track.is_track_live or track.is_youtube_replay or not track.youtube_video_id)
    expect(shouldShowTrackQuizButton(base)).toBe(true);
  });

  test('hides when there is no quiz or quiz is completed', () => {
    expect(shouldShowTrackQuizButton({ ...base, hasQuiz: false })).toBe(false);
    expect(shouldShowTrackQuizButton({ ...base, isQuizCompleted: true })).toBe(false);
  });

  test('hides when the track is upcoming', () => {
    expect(shouldShowTrackQuizButton({ ...base, isTrackUpcoming: true })).toBe(false);
  });

  test('hides for a live youtube track that is not a replay', () => {
    expect(
      shouldShowTrackQuizButton({
        ...base,
        isTrackLive: true,
        isYoutubeReplay: false,
        youtubeVideoId: 'abc12345678',
      }),
    ).toBe(false);
  });

  test('shows for a live youtube replay', () => {
    expect(
      shouldShowTrackQuizButton({
        ...base,
        isTrackLive: true,
        isYoutubeReplay: true,
        youtubeVideoId: 'abc12345678',
      }),
    ).toBe(true);
  });

  test('shows for a live track with no youtube video id', () => {
    expect(
      shouldShowTrackQuizButton({
        ...base,
        isTrackLive: true,
        isYoutubeReplay: false,
        youtubeVideoId: null,
      }),
    ).toBe(true);
  });

  test('shows for a non-live track even with a youtube video id', () => {
    expect(
      shouldShowTrackQuizButton({
        ...base,
        isTrackLive: false,
        isYoutubeReplay: false,
        youtubeVideoId: 'abc12345678',
      }),
    ).toBe(true);
  });
});

describe('nextTrackButtonClass', () => {
  test('uses secondary style when quiz is completed', () => {
    // static/src/xml/website_event_track_quiz_templates.xml:
    // btn-secondary when widget.track.completed else btn-light
    expect(nextTrackButtonClass(true)).toBe('btn-secondary');
  });

  test('uses light style when quiz is not completed', () => {
    expect(nextTrackButtonClass(false)).toBe('btn-light');
  });
});
