import { WebSerialDevice } from "./web-serial-device";
import type { SerialPortLike, SerialPortOptions } from "./web-serial-device";

// eslint-disable-next-line no-control-regex
export const WEIGHT_REGEX = /\x02([0-9.]+)(N?)\r/;
// eslint-disable-next-line no-control-regex
export const STATUS_REGEX = /\x02\?(.)\r/;

export const STATUS_BITS = {
  0: "SCALE_IN_MOTION",
  1: "OVER_CAPACITY",
  2: "UNDER_ZERO",
  3: "OUTSIDE_ZERO_RANGE",
  4: "CENTER_OF_ZERO",
  5: "NET_WEIGHT",
} as const;

export type ScaleStatusBit = (typeof STATUS_BITS)[keyof typeof STATUS_BITS];
export type ScaleStatus = Record<ScaleStatusBit, boolean>;

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Port of Odoo 20 iot_webserial WebSerialScale.
 *
 * Implements the Odoo web-serial scale protocol over an injected serial port.
 * Browser UI/widget integration is out of scope (see docs/diff/iot_webserial.md).
 */
export class WebSerialScale extends WebSerialDevice {
  tareEnabled = false;
  status: ScaleStatus = Object.fromEntries(
    Object.values(STATUS_BITS).map((status) => [status, false]),
  ) as ScaleStatus;

  constructor(serialPort: SerialPortLike) {
    super(serialPort);
  }

  get serialPortOptions(): SerialPortOptions {
    return { baudRate: 9600, stopBits: 1, parity: "even" };
  }

  async supported(): Promise<boolean> {
    await this.write("Ehello");
    const response = await this.readUntil("hello");
    const supported = response === "\x02E\rhello";

    if (supported) {
      await this.write("F");
      await this.readUntil("F");
    }

    return supported;
  }

  /** Returns the new weight, or null when it did not change / is not readable. */
  async readWeight(): Promise<number | null> {
    await this.write("W");
    const response = await this.readUntil("\r");

    const weightMatch = response.match(WEIGHT_REGEX);
    if (weightMatch) {
      this.tareEnabled = weightMatch[2] === "N";
      this.updateStatusFromStatusByte(0);
      return parseFloat(weightMatch[1] ?? "0");
    }

    const statusMatch = response.match(STATUS_REGEX);
    if (statusMatch) {
      const statusByte = (statusMatch[1] ?? "\0").charCodeAt(0);
      this.updateStatusFromStatusByte(statusByte);
      if (!this.tareEnabled && this.status.NET_WEIGHT) {
        this.tareEnabled = true;
        return 0;
      }
      this.tareEnabled = this.status.NET_WEIGHT;
      if (this.status.SCALE_IN_MOTION) {
        // If the scale is in motion, we wait and try to read again.
        await delay(100);
        return this.readWeight();
      }
    }

    return null;
  }

  updateStatusFromStatusByte(statusByte: number): void {
    for (const [bitNum, name] of Object.entries(STATUS_BITS)) {
      const bitMask = 1 << Number(bitNum);
      this.status[name] = Boolean(bitMask & statusByte);
    }
  }
}
