// Persistence of the running tour and of the tour recorder.
// Sources: odoo-old/addons/web_tour/static/src/tour_state.js (pinned
// 67611077d3ee) and static/src/tour_recorder/tour_recorder_state.js.
// localStorage is a caller-supplied KeyValueStorage, so this module is pure.

/** The subset of localStorage the tour states use. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** The keys of tour_state.js (:1-4). */
export const TOUR_STATE_KEYS = {
  currentTour: 'current_tour',
  config: 'current_tour.config',
  index: 'current_tour.index',
  onError: 'current_tour.on_error',
} as const;

export interface TourState {
  getCurrentTour(): string | null;
  setCurrentTour(tourName: string): void;
  getCurrentIndex(): number;
  setCurrentIndex(index: number): void;
  getCurrentConfig<T = Record<string, unknown>>(): T;
  setCurrentConfig(config: unknown): void;
  getCurrentTourOnError(): string | null;
  setCurrentTourOnError(): void;
  clear(): void;
}

/**
 * `tourState` (tour_state.js:10-44) over a storage. The defaults Odoo passes as
 * a second argument to getItem are ignored by localStorage, so a missing value
 * falls back to "0" for the index and "{}" for the config. An invalid index is
 * parseInt's NaN and an invalid config throws, as in Odoo.
 */
export function createTourState(storage: KeyValueStorage): TourState {
  return {
    getCurrentTour() {
      return storage.getItem(TOUR_STATE_KEYS.currentTour);
    },
    setCurrentTour(tourName) {
      storage.setItem(TOUR_STATE_KEYS.currentTour, tourName);
    },
    getCurrentIndex() {
      return parseInt(storage.getItem(TOUR_STATE_KEYS.index) ?? '0', 10);
    },
    setCurrentIndex(index) {
      storage.setItem(TOUR_STATE_KEYS.index, index.toString());
    },
    getCurrentConfig<T = Record<string, unknown>>(): T {
      return JSON.parse(storage.getItem(TOUR_STATE_KEYS.config) ?? '{}') as T;
    },
    setCurrentConfig(config) {
      storage.setItem(TOUR_STATE_KEYS.config, JSON.stringify(config));
    },
    getCurrentTourOnError() {
      return storage.getItem(TOUR_STATE_KEYS.onError);
    },
    setCurrentTourOnError() {
      storage.setItem(TOUR_STATE_KEYS.onError, '1');
    },
    clear() {
      storage.removeItem(TOUR_STATE_KEYS.onError);
      storage.removeItem(TOUR_STATE_KEYS.config);
      storage.removeItem(TOUR_STATE_KEYS.index);
      storage.removeItem(TOUR_STATE_KEYS.currentTour);
    },
  };
}

/** The keys of tour_recorder_state.js (:3-5). */
export const TOUR_RECORDER_STATE_KEYS = {
  tour: 'current_tour_recorder',
  record: 'current_tour_recorder.record',
  active: 'tour_recorder_active',
} as const;

export interface TourRecorderState {
  isRecording(): string;
  setIsRecording(isRecording: boolean): void;
  setCurrentTourRecorder(tour: unknown): void;
  getCurrentTourRecorder<T = unknown[]>(): T;
  clear(): void;
}

/**
 * `tourRecorderState` (tour_recorder_state.js:11-33) over a storage: the
 * recorded flag is "0"/"1" strings, the recording JSON defaults to "[]" and
 * clear removes the tour first, then the flag.
 */
export function createTourRecorderState(storage: KeyValueStorage): TourRecorderState {
  return {
    isRecording() {
      return storage.getItem(TOUR_RECORDER_STATE_KEYS.record) || '0';
    },
    setIsRecording(isRecording) {
      storage.setItem(TOUR_RECORDER_STATE_KEYS.record, isRecording ? '1' : '0');
    },
    setCurrentTourRecorder(tour) {
      storage.setItem(TOUR_RECORDER_STATE_KEYS.tour, JSON.stringify(tour));
    },
    getCurrentTourRecorder<T = unknown[]>(): T {
      return JSON.parse(storage.getItem(TOUR_RECORDER_STATE_KEYS.tour) || '[]') as T;
    },
    clear() {
      storage.removeItem(TOUR_RECORDER_STATE_KEYS.tour);
      storage.removeItem(TOUR_RECORDER_STATE_KEYS.record);
    },
  };
}
