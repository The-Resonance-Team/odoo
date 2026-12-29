export type SerialPortOptions = {
  baudRate: number;
  dataBits?: 7 | 8;
  parity?: 'none' | 'even' | 'odd';
  stopBits?: 1 | 2;
};

export type SerialReadResult = {
  value?: Uint8Array;
  done: boolean;
};

export type SerialReaderLike = {
  read(): Promise<SerialReadResult>;
  releaseLock(): void;
};

export type SerialWriterLike = {
  write(chunk: Uint8Array): Promise<void>;
  releaseLock(): void;
};

export type SerialReadableLike = {
  getReader(): SerialReaderLike;
};

export type SerialWritableLike = {
  getWriter(): SerialWriterLike;
};

export type SerialPortLike = {
  open(options: SerialPortOptions): Promise<void>;
  close(): Promise<void>;
  readable: SerialReadableLike | null;
  writable: SerialWritableLike | null;
  connected?: boolean;
};

export type SerialNavigatorLike = {
  getPorts(): Promise<SerialPortLike[]>;
};

export const READ_TIMEOUT_MS = 1000;
const DISCONNECTED_MESSAGE = 'The device has been disconnected';

/**
 * Port of Odoo 20 iot_webserial WebSerialDevice.
 *
 * Browser Web Serial transport is injected through SerialPortLike; no navigator
 * or DOM dependency is required. The read timeout and disconnect message follow
 * the Odoo source.
 */
export class WebSerialDevice {
  protected _encoder = new TextEncoder();
  protected _decoder = new TextDecoder();
  protected _serialPort: SerialPortLike;
  protected _readBuffer = '';

  constructor(serialPort: SerialPortLike) {
    this._serialPort = serialPort;
  }

  get serialPortOptions(): SerialPortOptions {
    throw new Error('Not implemented');
  }

  async open(): Promise<boolean> {
    await this._serialPort.open(this.serialPortOptions);
    if (await this.supported()) {
      return true;
    }
    await this._serialPort.close();
    return false;
  }

  async close(): Promise<void> {
    await this._serialPort.close();
  }

  async supported(): Promise<boolean> {
    return false;
  }

  async write(message: string): Promise<void> {
    if (!this._serialPort.writable) {
      throw new Error(DISCONNECTED_MESSAGE);
    }
    const writer = this._serialPort.writable.getWriter();
    await writer.write(this._encoder.encode(message));
    writer.releaseLock();
  }

  async readUntil(terminator: string): Promise<string> {
    if (!this._serialPort.readable) {
      throw new Error(DISCONNECTED_MESSAGE);
    }

    const reader = this._serialPort.readable.getReader();
    let result = this._readBuffer;
    this._readBuffer = '';
    const timer = setTimeout(() => {
      try {
        reader.releaseLock();
      } catch {
        // Odoo source releases without guarding; guard avoids an unhandled timer error.
      }
    }, READ_TIMEOUT_MS);
    try {
      while (!result.includes(terminator)) {
        // oxlint-disable-next-line no-await-in-loop -- serial reads must complete in order
        const { value, done } = await reader.read();
        if (done) {
          break;
        }
        if (value) {
          result += this._decoder.decode(value);
        }
      }
    } catch {
      throw new Error(DISCONNECTED_MESSAGE);
    } finally {
      clearTimeout(timer);
      try {
        reader.releaseLock();
      } catch {
        // Already released by the timeout path.
      }
    }

    const index = result.indexOf(terminator);
    if (index !== -1) {
      const end = index + terminator.length;
      this._readBuffer = result.slice(end) + this._readBuffer;
      return result.slice(0, end);
    }

    return result;
  }
}

export type WebSerialDeviceConstructor<T extends WebSerialDevice = WebSerialDevice> = new (
  serialPort: SerialPortLike,
) => T;

/**
 * Port of Odoo 20 openWebSerialDevice.
 *
 * Returns null when no serial navigator is available. Otherwise tries already
 * allowed, connected ports and returns the first device that opens successfully.
 */
export const openWebSerialDevice = async <T extends WebSerialDevice>(
  deviceClass: WebSerialDeviceConstructor<T>,
  serialNavigator: SerialNavigatorLike | null | undefined = (
    globalThis as { navigator?: { serial?: SerialNavigatorLike } }
  ).navigator?.serial,
): Promise<T | null> => {
  if (!serialNavigator) {
    return null;
  }

  const allowedPorts = await serialNavigator.getPorts();
  const connectedPorts = allowedPorts.filter((port) => port.connected);
  for (const port of connectedPorts) {
    const device = new deviceClass(port);
    // oxlint-disable-next-line no-await-in-loop -- stop at the first port that opens
    if (await device.open()) {
      return device;
    }
  }

  return null;
};
