import { describe, expect, test } from 'bun:test';

import {
  createTourRecorderState,
  createTourState,
  TOUR_RECORDER_STATE_KEYS,
  TOUR_STATE_KEYS,
  type KeyValueStorage,
} from '../index';

// Odoo source: odoo-old/addons/web_tour/static/src/tour_state.js:1-44 and
// tour_recorder/tour_recorder_state.js:3-33.

interface MemoryStorage extends KeyValueStorage {
  readonly values: Map<string, string>;
  readonly calls: string[];
}

function memoryStorage(initial: Record<string, string> = {}): MemoryStorage {
  const values = new Map(Object.entries(initial));
  const calls: string[] = [];
  return {
    values,
    calls,
    getItem(key) {
      calls.push(`get ${key}`);
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      calls.push(`set ${key}`);
      values.set(key, value);
    },
    removeItem(key) {
      calls.push(`remove ${key}`);
      values.delete(key);
    },
  };
}

describe('TOUR_STATE_KEYS', () => {
  test('the four localStorage keys', () => {
    expect(TOUR_STATE_KEYS).toEqual({
      currentTour: 'current_tour',
      config: 'current_tour.config',
      index: 'current_tour.index',
      onError: 'current_tour.on_error',
    });
  });
});

describe('tourState', () => {
  test('the current tour round-trips and defaults to null', () => {
    const storage = memoryStorage();
    const state = createTourState(storage);
    expect(state.getCurrentTour()).toBeNull();
    state.setCurrentTour('my_tour');
    expect(state.getCurrentTour()).toBe('my_tour');
    expect(storage.values.get('current_tour')).toBe('my_tour');
  });

  test('the index defaults to 0 and parses ints', () => {
    expect(createTourState(memoryStorage()).getCurrentIndex()).toBe(0);
    expect(createTourState(memoryStorage({ 'current_tour.index': '12' })).getCurrentIndex()).toBe(
      12,
    );
  });

  test('an invalid index is parseInt NaN, as in Odoo', () => {
    expect(
      createTourState(memoryStorage({ 'current_tour.index': 'abc' })).getCurrentIndex(),
    ).toBeNaN();
  });

  test('setting the index stores its string form', () => {
    const storage = memoryStorage();
    createTourState(storage).setCurrentIndex(3);
    expect(storage.values.get('current_tour.index')).toBe('3');
  });

  test('the config defaults to {} and round-trips', () => {
    const storage = memoryStorage();
    const state = createTourState(storage);
    expect(state.getCurrentConfig()).toEqual({});
    state.setCurrentConfig({ mode: 'manual', robot: true });
    expect(state.getCurrentConfig()).toEqual({ mode: 'manual', robot: true });
    expect(storage.values.get('current_tour.config')).toBe('{"mode":"manual","robot":true}');
  });

  test('an invalid config JSON throws, as in Odoo', () => {
    const state = createTourState(memoryStorage({ 'current_tour.config': 'not json' }));
    expect(() => state.getCurrentConfig()).toThrow();
  });

  test('the error flag is "1"', () => {
    const storage = memoryStorage();
    const state = createTourState(storage);
    expect(state.getCurrentTourOnError()).toBeNull();
    state.setCurrentTourOnError();
    expect(state.getCurrentTourOnError()).toBe('1');
  });

  test('clear removes every key in Odoo order', () => {
    const storage = memoryStorage({
      current_tour: 'my_tour',
      'current_tour.config': '{}',
      'current_tour.index': '1',
      'current_tour.on_error': '1',
    });
    createTourState(storage).clear();
    expect(storage.values.size).toBe(0);
    expect(storage.calls).toEqual([
      'remove current_tour.on_error',
      'remove current_tour.config',
      'remove current_tour.index',
      'remove current_tour',
    ]);
  });
});

describe('TOUR_RECORDER_STATE_KEYS', () => {
  test('the recorder keys', () => {
    expect(TOUR_RECORDER_STATE_KEYS).toEqual({
      tour: 'current_tour_recorder',
      record: 'current_tour_recorder.record',
      active: 'tour_recorder_active',
    });
  });
});

describe('tourRecorderState', () => {
  test('the recorded flag is "0" by default and "1"/"0" when set', () => {
    const storage = memoryStorage();
    const state = createTourRecorderState(storage);
    expect(state.isRecording()).toBe('0');
    state.setIsRecording(true);
    expect(state.isRecording()).toBe('1');
    state.setIsRecording(false);
    expect(state.isRecording()).toBe('0');
  });

  test('the recording round-trips and defaults to []', () => {
    const storage = memoryStorage();
    const state = createTourRecorderState(storage);
    expect(state.getCurrentTourRecorder()).toEqual([]);
    state.setCurrentTourRecorder([{ trigger: 'button' }]);
    expect(state.getCurrentTourRecorder()).toEqual([{ trigger: 'button' }]);
  });

  test('an empty stored recording falls back to [], like the Odoo ||', () => {
    const state = createTourRecorderState(memoryStorage({ current_tour_recorder: '' }));
    expect(state.getCurrentTourRecorder()).toEqual([]);
  });

  test('clear removes the tour then the flag', () => {
    const storage = memoryStorage({
      current_tour_recorder: '[]',
      'current_tour_recorder.record': '1',
    });
    createTourRecorderState(storage).clear();
    expect(storage.values.size).toBe(0);
    expect(storage.calls).toEqual([
      'remove current_tour_recorder',
      'remove current_tour_recorder.record',
    ]);
  });
});
