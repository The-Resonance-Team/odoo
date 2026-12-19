// Public entry point: pure ports of Odoo 20 bus behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// The websocket transport lives in apps/api (apps/api/src/bus), the ORM
// writes and the PostgreSQL NOTIFY stay with the storage and service layers;
// docs/diff/bus.md maps every method to ported, gap or out of scope.
//
// Presence is part of the scope even though Odoo 20 moved it from bus to mail
// (commit 7100c69c); lib/presence.ts cites the mail files in the pinned
// checkout.

export type { ChannelInput, ChannelKey, ChannelRecord } from './lib/channel';
export {
  channelKey,
  channelWithDb,
  isChannelRecord,
  isDeprecatedPartnerChannel,
  parseChannel,
} from './lib/channel';

export { jsonDump, utf8ByteLength } from './lib/json';

export {
  DEFAULT_NOTIFY_PAYLOAD_MAX_LENGTH,
  getNotifyPayloads,
  parseNotifyPayloadMaxLength,
} from './lib/notify';

export type {
  BusWrite,
  BusWritePlan,
  PreparePayload,
  PreparedPayload,
  QueuedNotification,
} from './lib/bus-message';
export { mergeChannels, planBusWrites, preparePayload, SKIP_NOTIFICATION } from './lib/bus-message';

export type {
  BusRow,
  ChannelFetchRange,
  ChannelNotifications,
  StoredNotification,
} from './lib/poll';
export {
  collapseChannelsByLastId,
  groupNotificationsByChannel,
  sortNotificationsById,
} from './lib/poll';

export type { BusSession, SubscribeData, SubscribeDataInput } from './lib/subscribe';
export {
  assertStringChannels,
  buildBusChannelList,
  prepareSubscribeData,
  shouldResetLastId,
} from './lib/subscribe';

export { computeGcCutoff, DEFAULT_GC_RETENTION_SECONDS } from './lib/gc';

export type {
  ActivePresenceStatus,
  PresenceChannel,
  PresenceChannelTarget,
  PresenceCloseInput,
  PresenceClosePlan,
  PresenceNotificationValues,
  PresenceStatus,
  PresenceUpdateValues,
} from './lib/presence';
export {
  AWAY_TIMER,
  computePresenceGcCutoff,
  computePresenceNotification,
  computePresenceOnClose,
  computePresenceUpdate,
  DISCONNECTION_TIMER,
  parsePresenceChannel,
  PRESENCE_CHANNEL_PREFIX,
  PRESENCE_OUTDATED_TIMER,
  UPDATE_PRESENCE_DELAY,
} from './lib/presence';

export type {
  BusFetchPlan,
  BusNotification,
  DispatchState,
  HistoryEntry,
  ReleaseOptions,
  ReleaseResult,
} from './lib/channel-topic';
export { ChannelTopic, planBusFetch } from './lib/channel-topic';
