// Ports of link.tracker.click._prepare_click_values_from_route
// (link_tracker.py:387-391), the click counts of link_tracker.py:78-87 and
// utm.py:13-21, and the preview/bot decision of controller/main.py:13-25.
import { describe, expect, test } from 'bun:test';

import { countsForRecordIds, prepareClickValues, shouldTrackClick } from '../index';

describe('_compute_count / _compute_clicks_count (link_tracker.py:78-87, utm.py:13-21)', () => {
  test('counts are aligned with the ids and missing groups are 0', () => {
    expect(
      countsForRecordIds(
        [1, 2, 3],
        [
          [1, 4],
          [3, 2],
        ],
      ),
    ).toEqual([4, 0, 2]);
    expect(countsForRecordIds([], [[1, 4]])).toEqual([]);
  });
});

describe('_prepare_click_values_from_route (link_tracker.py:387-391)', () => {
  const fieldNames = ['campaign_id', 'link_id', 'ip', 'country_id'];

  test('only field values from the route are kept', () => {
    expect(prepareClickValues(fieldNames, { link_id: 5, ip: '1.2.3.4', ignored: 'x' })).toEqual({
      link_id: 5,
      ip: '1.2.3.4',
    });
  });

  test('country_code resolves country_id when none was given', () => {
    expect(prepareClickValues(fieldNames, { country_code: 'BE' }, { BE: 21 })).toEqual({
      country_id: 21,
    });
  });

  test('an existing country_id wins and an unknown code leaves False', () => {
    expect(
      prepareClickValues(fieldNames, { country_id: 9, country_code: 'BE' }, { BE: 21 }),
    ).toEqual({ country_id: 9 });
    expect(prepareClickValues(fieldNames, { country_code: 'ZZ' }, { BE: 21 })).toEqual({
      country_id: false,
    });
  });
});

describe('full_url_redirect (controller/main.py:13-25; test_no_preview_tracking)', () => {
  test('preview requests and bots are not counted', () => {
    expect(shouldTrackClick({ linkPreviewHeader: '1', isBot: false })).toBe(false);
    expect(shouldTrackClick({ linkPreviewHeader: null, isBot: true })).toBe(false);
  });

  test('a regular request is counted, and an empty header is no preview', () => {
    expect(shouldTrackClick({ linkPreviewHeader: null, isBot: false })).toBe(true);
    expect(shouldTrackClick({ linkPreviewHeader: '', isBot: false })).toBe(true);
  });
});
