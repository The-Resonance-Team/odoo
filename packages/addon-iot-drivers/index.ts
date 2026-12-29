// Public entry point: pure ports of Odoo 20 iot_drivers behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// The hardware/OS runtime (threads, USB/serial/CUPS/DBus, websocket/HTTP
// servers, Wi-Fi/Nginx/systemd, certificate download, Odoo RPC, logging and
// browser control) is intentionally out of scope: this package ports the
// deterministic domain decisions and payload shapes those runtimes depend on.
// docs/diff/iot_drivers.md maps every ported area and gap.

export type {
  ChangeDetectionInput,
  ChangeDetectionResult,
  IotBoxIdentity,
  IotBoxSnapshot,
  IotBoxState,
  IotDeviceRecord,
  SetupDevicePayload,
} from './lib/box';
export { buildDevicesPayload, computeIotBoxDomain, detectIotBoxChanges } from './lib/box';

export type {
  ActionExecutionInput,
  ActionExecutionResult,
  ActionPlan,
  DriverActionData,
  DriverActionResponse,
} from './lib/driver';
export { executeDriverAction, isDuplicateAction, shouldEmitDeviceChanged } from './lib/driver';

export type {
  AddDeviceDecision,
  SupportedDriverDescriptor,
  UnsupportedDeviceRecord,
  UpdatePlan,
} from './lib/interface';
export {
  decideAddDevice,
  planInterfaceUpdate,
  selectSupportedDriver,
  sortDriversByPriority,
  unsupportedDeviceRecord,
} from './lib/interface';

export type {
  AddRequestResult,
  DeviceChangedInput,
  DeviceChangedPlan,
  EventPayload,
  ListenerRequest,
  SessionMatch,
  SessionState,
} from './lib/event-manager';
export {
  addListenerSession,
  planDeviceChanged,
  popExpiredEvents,
  pruneExpiredSessions,
} from './lib/event-manager';

export type {
  BaseResponse,
  CommunicationType,
  MessageInput,
  MessagePlan,
} from './lib/communication';
export { buildBaseResponse, planMessageHandling } from './lib/communication';

export type { NetworkQuality, ParsedUrl, ServerConfValues } from './lib/helpers';
export {
  ValueError,
  buildServerConf,
  classifyNetworkQuality,
  clearedServerConf,
  computeIotHandlersAddonName,
  getIdentifierString,
  isUrlValid,
  parseIoTUrl,
  parseTokenLegacyOrUrl,
} from './lib/helpers';

export type { WifiQrInput } from './lib/wifi';
export { buildAccessPointSsid, getQrDataForWifi } from './lib/wifi';

export type { UpdateDay } from './lib/upgrade';
export { getLastStableOdooVersion, getUpdateDay, listUpdateDays } from './lib/upgrade';

export type { ProtectInput } from './lib/route';
export { isProtectedRequestAuthorized } from './lib/route';
