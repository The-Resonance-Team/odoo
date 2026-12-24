import { describe, expect, test } from 'bun:test';

import { defaultWidescreenOption, isMobileChatDisabled } from '../index';

// Odoo source: odoo-old/addons/website_event_track_live/controllers/session.py
// (pinned 67611077d3ee), :12-20. No Odoo test covers it; the cases are derived
// from the source.

const track = (overrides = {}) => ({
  youtubeVideoUrl: 'https://youtu.be/abcdefghijk',
  isYoutubeReplay: false,
  isTrackSoon: false,
  isTrackLive: false,
  isTrackDone: false,
  ...overrides,
});

describe('defaultWidescreenOption (:12-15)', () => {
  test('a missing option defaults to the YouTube frame condition', () => {
    expect(defaultWidescreenOption({}, track({ isYoutubeReplay: true }))).toBe(true);
    expect(defaultWidescreenOption({}, track({ isTrackSoon: true }))).toBe(true);
    expect(defaultWidescreenOption({}, track({ isTrackLive: true }))).toBe(true);
    expect(defaultWidescreenOption({}, track({ isTrackDone: true }))).toBe(true);
  });

  test('without a video URL or a matching time state it is false', () => {
    expect(defaultWidescreenOption({}, track())).toBe(false);
    expect(defaultWidescreenOption({}, track({ youtubeVideoUrl: null, isTrackLive: true }))).toBe(
      false,
    );
  });

  test('an explicit option is kept as given, including the string 0', () => {
    expect(defaultWidescreenOption({ widescreen: '0' }, track({ isTrackLive: true }))).toBe('0');
    expect(defaultWidescreenOption({ widescreen: '1' }, track())).toBe('1');
    expect(defaultWidescreenOption({ widescreen: true }, track())).toBe(true);
    expect(defaultWidescreenOption({ widescreen: false }, track({ isTrackLive: true }))).toBe(
      false,
    );
  });
});

describe('isMobileChatDisabled (:16-20)', () => {
  const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36';
  const ipad = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15';
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15';
  const desktop = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36';

  test('Android, iPad and iPhone are disabled', () => {
    expect(isMobileChatDisabled(android)).toBe(true);
    expect(isMobileChatDisabled(ipad)).toBe(true);
    expect(isMobileChatDisabled(iphone)).toBe(true);
  });

  test('the match is case-sensitive', () => {
    expect(isMobileChatDisabled(android.toLowerCase())).toBe(false);
  });

  test('other and missing user agents are not disabled', () => {
    expect(isMobileChatDisabled(desktop)).toBe(false);
    expect(isMobileChatDisabled('')).toBe(false);
    expect(isMobileChatDisabled(null)).toBe(false);
    expect(isMobileChatDisabled(undefined)).toBe(false);
  });
});
