// The pure part of the bus dispatcher's channel topic: notification history,
// waiting-room catch-up, dispatch selection and claim/release bookkeeping.
// Source: odoo-old/addons/bus/bus_dispatcher.py (pinned 67611077d3ee):
// - ChannelTopic :118-238
// - BusDispatcher.subscribe/unsubscribe :396-441
// - _claim :477-489
// - _release_claims :491-525
// - _fetch :527-541
import type { ChannelKey } from './channel';

/** One notification as the dispatcher sees it: id and decoded message. */
export interface BusNotification {
  readonly id: number;
  readonly message: unknown;
}

/** One entry of the safety-window history (:176-201). */
export interface HistoryEntry {
  /** Monotonic time the notification was dispatched, in seconds. */
  readonly at: number;
  readonly id: number;
}

export type DispatchState = 'DIRTY' | 'IDLE' | 'IN_FLIGHT' | 'QUEUED';

export interface ReleaseOptions<Subscriber> {
  /** Roll back the claim: restore the waiting room and requeue (:491-525). */
  readonly rollback?: boolean;
  /**
   * The dispatcher's topics_by_websocket: a waiting subscriber that left
   * during the claim is not restored. When omitted every snapshot entry is
   * kept.
   */
  readonly topicsOf?: (subscriber: Subscriber) => ReadonlySet<ChannelTopic<Subscriber>> | undefined;
}

export interface ReleaseResult {
  /** The topic has no subscriber left and can be dropped (:460-475). */
  readonly dropped: boolean;
  /** The topic went back to QUEUED for a retry or a dirty notify. */
  readonly requeued: boolean;
}

/** Index after the last notification whose id is at most `id` (bisect_right). */
function bisectRightById(notifications: readonly BusNotification[], id: number): number {
  let low = 0;
  let high = notifications.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (notifications[middle].id <= id) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * The subscriber list and dispatch state of one channel. Odoo's class also
 * holds websocket objects; the subscriber is a generic here so the state
 * machine stays transport-free.
 */
export class ChannelTopic<Subscriber = unknown> {
  /**
   * How long (in seconds) the ids of dispatched notifications are held back
   * to avoid duplicates and missed notifications from concurrent
   * transactions (:140-148).
   */
  static readonly MAX_HISTORY_SEC = 10;

  readonly channel: ChannelKey;
  readonly waitingRoom = new Map<Subscriber, number>();
  waitingRoomSnapshot = new Map<Subscriber, number>();
  websockets = new Set<Subscriber>();

  private dispatchState: DispatchState = 'IDLE';
  private readonly historyEntries: HistoryEntry[] = [];
  private lastFetchedIdValue: number;

  constructor(channel: ChannelKey, lastFetchedId: number) {
    this.channel = channel;
    this.lastFetchedIdValue = lastFetchedId;
  }

  get state(): DispatchState {
    return this.dispatchState;
  }

  get lastFetchedId(): number {
    return this.lastFetchedIdValue;
  }

  get history(): readonly HistoryEntry[] {
    return this.historyEntries;
  }

  /** excluded_ids (:171-174): the ids still inside the safety window. */
  get excludedIds(): Set<number> {
    return new Set(this.historyEntries.map(({ id }) => id));
  }

  /**
   * subscribe (:396-435): a new subscriber waits in the waiting room until
   * its catch-up ran. An idle topic is queued, an in-flight one becomes dirty
   * so it is fetched again after the claim. Returns false when the subscriber
   * already is a full subscriber, waiting, or claimed.
   */
  subscribe(subscriber: Subscriber, lastFetchedId: number): boolean {
    if (
      this.websockets.has(subscriber) ||
      this.waitingRoom.has(subscriber) ||
      this.waitingRoomSnapshot.has(subscriber)
    ) {
      return false;
    }
    this.waitingRoom.set(subscriber, lastFetchedId);
    if (this.dispatchState === 'IDLE') this.dispatchState = 'QUEUED';
    else if (this.dispatchState === 'IN_FLIGHT') this.dispatchState = 'DIRTY';
    return true;
  }

  /**
   * unsubscribe (:436-442): remove the subscriber from the full subscribers
   * and the waiting room (a claimed snapshot is resolved on release).
   * Returns true when the topic has nobody left.
   */
  unsubscribe(subscriber: Subscriber): boolean {
    this.websockets.delete(subscriber);
    this.waitingRoom.delete(subscriber);
    return this.isEmpty();
  }

  /**
   * _drop_topic_if_empty (:460-475): a claimed topic is kept until the
   * worker releases it, because its snapshot may still hold subscribers.
   */
  isEmpty(): boolean {
    return (
      this.websockets.size === 0 &&
      this.waitingRoom.size === 0 &&
      this.dispatchState !== 'IN_FLIGHT' &&
      this.dispatchState !== 'DIRTY'
    );
  }

  /** _claim (:477-489): mark in flight and swap the waiting room into a snapshot. */
  claim(): void {
    this.dispatchState = 'IN_FLIGHT';
    this.waitingRoomSnapshot = new Map(this.waitingRoom);
    this.waitingRoom.clear();
  }

  /**
   * _release_claims (:491-525): after a claim, either promote the snapshot to
   * full subscribers (success) or restore it to the waiting room (rollback).
   * A dirty topic, or a rolled back one, is queued again.
   */
  release(options: ReleaseOptions<Subscriber> = {}): ReleaseResult {
    const rollback = options.rollback ?? false;
    const wasDirty = this.dispatchState === 'DIRTY';
    this.dispatchState = 'IDLE';
    const retained = [...this.waitingRoomSnapshot].filter(([subscriber]) => {
      if (options.topicsOf === undefined) return true;
      return options.topicsOf(subscriber)?.has(this) ?? false;
    });
    if (rollback) {
      for (const [subscriber, lastFetchedId] of retained) {
        this.waitingRoom.set(subscriber, lastFetchedId);
      }
    } else {
      for (const [subscriber] of retained) this.websockets.add(subscriber);
    }
    this.waitingRoomSnapshot = new Map();
    if (this.isEmpty()) return { dropped: true, requeued: false };
    if (wasDirty || rollback) {
      this.dispatchState = 'QUEUED';
      return { dropped: false, requeued: true };
    }
    return { dropped: false, requeued: false };
  }

  /**
   * _update_history (:176-201): record dispatched ids and drop the oldest
   * ones once they are older than MAX_HISTORY_SEC. last_fetched_id advances
   * only past a contiguous expired prefix, so an id above an expired one is
   * never fetched again by accident (the comment at :182-193).
   */
  updateHistory(notifications: readonly BusNotification[], now: number): void {
    for (const notification of notifications) {
      this.insertHistory({ at: now, id: notification.id });
    }
    let lastExpired = -1;
    for (const [index, entry] of this.historyEntries.entries()) {
      if (now - entry.at > ChannelTopic.MAX_HISTORY_SEC) lastExpired = index;
      else break;
    }
    if (lastExpired !== -1) {
      this.lastFetchedIdValue = Math.max(
        this.lastFetchedIdValue,
        this.historyEntries[lastExpired].id,
      );
      this.historyEntries.splice(0, lastExpired + 1);
    }
  }

  /**
   * dispatch_notifications (:217-238): first catch every waiting-room
   * subscriber up from its own last id, then forward the notifications newer
   * than last_fetched_id, minus the safety-window ids, to the full
   * subscribers and record them in the history.
   */
  dispatchNotifications(
    notifications: readonly BusNotification[],
    forward: (subscriber: Subscriber, notifications: readonly BusNotification[]) => void,
    now: number,
  ): void {
    if (notifications.length === 0) return;
    for (const [subscriber, lastFetchedId] of this.waitingRoomSnapshot) {
      const catchupFrom = bisectRightById(notifications, lastFetchedId);
      if (catchupFrom === notifications.length) continue;
      forward(subscriber, notifications.slice(catchupFrom));
    }
    const newFrom = bisectRightById(notifications, this.lastFetchedIdValue);
    const excluded = this.excludedIds;
    const fresh = notifications.slice(newFrom).filter(({ id }) => !excluded.has(id));
    if (fresh.length === 0) return;
    for (const subscriber of this.websockets) forward(subscriber, fresh);
    this.updateHistory(fresh, now);
  }

  /** insort_right of (id, at): after every entry with a smaller (id, at) pair. */
  private insertHistory(entry: HistoryEntry): void {
    let low = 0;
    let high = this.historyEntries.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      const current = this.historyEntries[middle];
      if (current.id < entry.id || (current.id === entry.id && current.at <= entry.at)) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    this.historyEntries.splice(low, 0, entry);
  }
}

/** The lower bound to fetch for each channel, and the ids to exclude. */
export interface BusFetchPlan {
  readonly channelsByLastFetchedId: ReadonlyMap<number, readonly ChannelKey[]>;
  readonly excludedIds: ReadonlySet<number>;
}

/**
 * BusDispatcher._fetch (:527-541): group channels by the id to fetch from. A
 * topic with waiting subscribers uses the minimum of its last fetched id and
 * the subscribers' ids (they need older notifications too); only a fully
 * subscribed topic contributes its excluded ids.
 */
export function planBusFetch<Subscriber>(topics: Iterable<ChannelTopic<Subscriber>>): BusFetchPlan {
  const channelsByLastFetchedId = new Map<number, ChannelKey[]>();
  const excludedIds = new Set<number>();
  for (const topic of topics) {
    let lastFetchedId = topic.lastFetchedId;
    if (topic.waitingRoomSnapshot.size > 0) {
      lastFetchedId = Math.min(lastFetchedId, ...topic.waitingRoomSnapshot.values());
    } else {
      for (const id of topic.excludedIds) excludedIds.add(id);
    }
    const channels = channelsByLastFetchedId.get(lastFetchedId) ?? [];
    channels.push(topic.channel);
    channelsByLastFetchedId.set(lastFetchedId, channels);
  }
  return { channelsByLastFetchedId, excludedIds };
}
