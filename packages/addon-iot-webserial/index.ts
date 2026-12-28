export type {
  SerialNavigatorLike,
  SerialPortLike,
  SerialPortOptions,
  SerialReadResult,
  SerialReadableLike,
  SerialReaderLike,
  SerialWritableLike,
  SerialWriterLike,
  WebSerialDeviceConstructor,
} from "./lib/web-serial-device";
export {
  READ_TIMEOUT_MS,
  WebSerialDevice,
  openWebSerialDevice,
} from "./lib/web-serial-device";

export type { ScaleStatus, ScaleStatusBit } from "./lib/web-serial-scale";
export {
  STATUS_BITS,
  STATUS_REGEX,
  WEIGHT_REGEX,
  WebSerialScale,
} from "./lib/web-serial-scale";
