import { describe, expect, test } from 'bun:test';

import { parseBusEvent, parseSendEvent, parseSubscribeEvent } from './bus.protocol';

describe('parseBusEvent', () => {
  test('reads the mandatory event_name and optional data', () => {
    expect(parseBusEvent('{"event_name":"subscribe","data":{"channels":[]}}')).toEqual({
      eventName: 'subscribe',
      data: { channels: [] },
    });
    expect(parseBusEvent('{"event_name":"update_presence"}')).toEqual({
      eventName: 'update_presence',
      data: undefined,
    });
  });

  test('rejects invalid JSON and a missing event_name', () => {
    expect(parseBusEvent('not json')).toBeNull();
    expect(parseBusEvent('[]')).toBeNull();
    expect(parseBusEvent('{"data":{}}')).toBeNull();
  });
});

describe('parseSubscribeEvent', () => {
  test('accepts string channels, an integer last and check_outdated', () => {
    expect(
      parseSubscribeEvent({ channels: ['alpha', 'beta'], last: 7, check_outdated: true }),
    ).toEqual({ channels: ['alpha', 'beta'], last: 7, checkOutdated: true });
  });

  test('treats a missing or invalid last as null', () => {
    expect(parseSubscribeEvent({ channels: [] })?.last).toBeNull();
    expect(parseSubscribeEvent({ channels: [], last: -1 })?.last).toBeNull();
    expect(parseSubscribeEvent({ channels: [], last: 1.5 })?.last).toBeNull();
    expect(parseSubscribeEvent({ channels: [], last: '7' })?.last).toBeNull();
  });

  test('rejects a non-array or non-string channel list', () => {
    expect(parseSubscribeEvent({ channels: 'alpha' })).toBeNull();
    expect(parseSubscribeEvent({ channels: [1] })).toBeNull();
    expect(parseSubscribeEvent(null)).toBeNull();
  });
});

describe('parseSendEvent', () => {
  test('requires a channel and a type', () => {
    expect(parseSendEvent({ channel: 'demo', type: 'demo/echo', payload: 1 })).toEqual({
      channel: 'demo',
      type: 'demo/echo',
      payload: 1,
    });
    expect(parseSendEvent({ channel: 'demo' })).toBeNull();
    expect(parseSendEvent('demo')).toBeNull();
  });
});
