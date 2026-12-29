// Public entry point: pure ports of Odoo 20 mail_tracking behavior.
// Implementation lives in lib/ and is private (packages/README.md). Recordsets,
// ORM reads and writes, views, security, assets and translations are not
// ported; docs/diff/mail_tracking.md maps every method to ported, gap or out of
// scope.

export type {
  TrackingFieldAccessValues,
  TrackingFieldRef,
  TrackingFreeFieldAccessValues,
} from './lib/tracking-value-access';
export { hasTrackingFieldAccess, hasTrackingFreeFieldAccess } from './lib/tracking-value-access';

export type {
  EmptyTrackingMessage,
  MessageCommand,
  MessageCopyTrackingPlan,
  MessageCopyTrackingValues,
  MessageCreatePlan,
  MessageCreateValues,
  MessageTrackingCommands,
  TrackingCommandPlan,
  TrackingValueCreate,
  TrackingValueCreateCommand,
  TrackingValueWrite,
} from './lib/message-tracking';
export {
  filterEmptyMessagesWithoutTracking,
  isTrackingValueCreateCommand,
  MESSAGE_COPY_TRACKING_ERROR,
  planMessageCopyTracking,
  planMessageCreate,
  planTrackingData,
  TRACKING_VALUE_INPUT_ONLY_KEYS,
} from './lib/message-tracking';

export type {
  MessageCreateTrackingValues,
  MessageRenderParameters,
  MessageRenderParametersInput,
} from './lib/thread-tracking';
export {
  checkCanUpdateMessageContent,
  computeMessageRenderParameters,
  getLogValidParameters,
  getMessageCreateValidFieldNames,
  LOG_TRACKING_FIELD_NAMES,
  MAIL_POST_SOURCE_TECHNICAL_USAGE,
  MESSAGE_CREATE_TRACKING_FIELD_NAMES,
  MESSAGE_TRACKING_UPDATE_ERROR,
  planMessageCreateTracking,
} from './lib/thread-tracking';

export type {
  FieldUnlinkTrackingInput,
  TrackingFieldDefinition,
  TrackingFieldInfo,
  TrackingFieldInfoWrite,
  TrackingValueRecord,
} from './lib/field-unlink-tracking';
export { planFieldUnlinkTracking } from './lib/field-unlink-tracking';

export type { ComposeMailSourceValues, ComposeMailStaticValues } from './lib/mail-compose-message';
export { computeComposeMailStaticValues } from './lib/mail-compose-message';
