import { describe, expect, test } from 'bun:test';

import {
  NEXT_TRACK_SUGGESTION_FILTER,
  NEXT_TRACK_SUGGESTION_LIMIT,
  nextSuggestionTimer,
  planNextTrackSuggestion,
  planSuggestionCover,
  prepareTrackSuggestionValues,
} from '../index';

// Odoo sources: odoo-old/addons/website_event_track_live/controllers/
// track_live.py:11-36 and static/src/interactions/website_event_track{,_suggestion}.js
// (pinned 67611077d3ee). No Odoo test covers them; the cases are derived.

const current = {
  name: 'Opening',
  websiteImageUrl: 'https://img.youtube.com/vi/abcdefghijk/maxresdefault.jpg',
};
const suggestion = {
  id: 7,
  name: 'Next talk',
  speakerName: 'Ada',
  websiteUrl: '/event/x/track/7',
};

describe('prepareTrackSuggestionValues (_prepare_track_suggestion_values, track_live.py:25-36)', () => {
  test('the RPC payload keeps the snake_case keys', () => {
    expect(prepareTrackSuggestionValues(current, suggestion)).toEqual({
      current_track: { name: 'Opening', website_image_url: current.websiteImageUrl },
      suggestion: {
        id: 7,
        name: 'Next talk',
        speaker_name: 'Ada',
        website_url: '/event/x/track/7',
      },
    });
  });

  test('an empty speaker name is kept as null', () => {
    expect(
      prepareTrackSuggestionValues(current, { ...suggestion, speakerName: null }).suggestion
        .speaker_name,
    ).toBeNull();
  });
});

describe('planNextTrackSuggestion (get_next_track_suggestion, track_live.py:19-23)', () => {
  test('no suggestion means false over RPC, null here', () => {
    expect(planNextTrackSuggestion(current, null)).toBeNull();
  });

  test('a suggestion is prepared', () => {
    expect(planNextTrackSuggestion(current, suggestion)).toEqual(
      prepareTrackSuggestionValues(current, suggestion),
    );
  });
});

describe('NEXT_TRACK_SUGGESTION_FILTER and NEXT_TRACK_SUGGESTION_LIMIT (:15-18)', () => {
  test('only tracks with a YouTube URL, one at most', () => {
    expect(NEXT_TRACK_SUGGESTION_FILTER).toEqual(['youtube_video_url', '!=', false]);
    expect(NEXT_TRACK_SUGGESTION_LIMIT).toBe(1);
  });
});

describe('planSuggestionCover (showSuggestion, website_event_track_live.js:114-135)', () => {
  const dataset = {
    trackName: 'Opening',
    trackWebsiteImageUrl: 'https://example.com/image.jpg',
  };

  test('an existing outro is left alone', () => {
    expect(planSuggestionCover({ hasOutro: true, nextSuggestion: null, dataset })).toBeNull();
    expect(
      planSuggestionCover({
        hasOutro: true,
        nextSuggestion: prepareTrackSuggestionValues(current, suggestion),
        dataset,
      }),
    ).toBeNull();
  });

  test('a suggestion renders the suggestion template with the RPC result', () => {
    const values = prepareTrackSuggestionValues(current, suggestion);
    expect(planSuggestionCover({ hasOutro: false, nextSuggestion: values, dataset })).toEqual({
      template: 'website_event_track_live.website_event_track_suggestion',
      data: values,
    });
  });

  test('no suggestion renders the replay template from the dataset, with the wesite_image_url spelling', () => {
    expect(planSuggestionCover({ hasOutro: false, nextSuggestion: null, dataset })).toEqual({
      template: 'website_event_track_live.website_event_track_replay_suggestion',
      data: {
        current_track: { name: 'Opening', wesite_image_url: 'https://example.com/image.jpg' },
      },
    });
  });
});

describe('nextSuggestionTimer (updateTimer, website_event_track_suggestion.js:44-51)', () => {
  test('above 1 it counts down and displays the new value with a leading space', () => {
    expect(nextSuggestionTimer(30)).toEqual({ timer: 29, label: ' 29', redirect: false });
  });

  test('at 1 or below it redirects and keeps the timer', () => {
    expect(nextSuggestionTimer(1)).toEqual({ timer: 1, label: null, redirect: true });
    expect(nextSuggestionTimer(0)).toEqual({ timer: 0, label: null, redirect: true });
  });

  test('the second at 2 becomes 1 without redirecting', () => {
    expect(nextSuggestionTimer(2)).toEqual({ timer: 1, label: ' 1', redirect: false });
  });
});
