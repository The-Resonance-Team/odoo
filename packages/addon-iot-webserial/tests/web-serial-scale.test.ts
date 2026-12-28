import { describe, expect, test } from "bun:test";

import { STATUS_BITS, WebSerialScale } from "../index";
import { FakeSerialPort } from "./fake-serial-port";

const openScale = async () => {
  const port = new FakeSerialPort();
  const scale = new WebSerialScale(port as never);
  const openPromise = scale.open();
  await port.simulateResponse("\x02E\rhelloF");
  await openPromise;
  port.writeBuffer = "";
  return { port, scale };
};

describe("WebSerialScale (Odoo 20 iot_webserial)", () => {
  test("opens scale if correct response is received", async () => {
    const port = new FakeSerialPort();
    const scale = new WebSerialScale(port as never);

    const openPromise = scale.open();

    await port.expectWrite("Ehello");
    await port.simulateResponse("\x02E\rhello");
    await port.expectWrite("F");
    await port.simulateResponse("F");
    await expect(openPromise).resolves.toBe(true);
  });

  test("does not open scale if bad response is received", async () => {
    const port = new FakeSerialPort();
    const scale = new WebSerialScale(port as never);

    const openPromise = scale.open();

    await port.expectWrite("Ehello");
    // Odoo test used "NOT A SCALE"; include "hello" terminator so readUntil
    // returns the wrong handshake (decision: mismatch => not supported).
    await port.simulateResponse("NOT A hello");
    await expect(openPromise).resolves.toBe(false);
  });

  test("reads gross weight", async () => {
    const { port, scale } = await openScale();

    const weightPromise = scale.readWeight();

    await port.expectWrite("W");
    await port.simulateResponse("\x0201.234\r");
    await expect(weightPromise).resolves.toBe(1.234);
    expect(scale.tareEnabled).toBe(false);
  });

  test("reads net weight", async () => {
    const { port, scale } = await openScale();

    const weightPromise = scale.readWeight();

    await port.expectWrite("W");
    await port.simulateResponse("\x0201.234N\r");
    await expect(weightPromise).resolves.toBe(1.234);
    expect(scale.tareEnabled).toBe(true);
  });

  test("retries reading if the scale is in motion", async () => {
    const { port, scale } = await openScale();

    const weightPromise = scale.readWeight();

    await port.expectWrite("W");
    await port.simulateResponse("\x02?\x01\r");
    await new Promise((resolve) => setTimeout(resolve, 120));
    await port.expectWrite("W");
    await port.simulateResponse("\x0201.234\r");
    await expect(weightPromise).resolves.toBe(1.234);
  });

  test("returns 0 on status response if tare has just been enabled", async () => {
    const { port, scale } = await openScale();

    const weightPromise = scale.readWeight();

    await port.expectWrite("W");
    await port.simulateResponse("\x02?\x30\r");
    await expect(weightPromise).resolves.toBe(0);
    expect(scale.tareEnabled).toBe(true);
  });

  test("returns null on status response if tare is already enabled", async () => {
    const { port, scale } = await openScale();
    scale.tareEnabled = true;

    const weightPromise = scale.readWeight();

    await port.expectWrite("W");
    await port.simulateResponse("\x02?\x30\r");
    await expect(weightPromise).resolves.toBe(null);
    expect(scale.tareEnabled).toBe(true);
  });

  test("returns null for any other status response", async () => {
    const { port, scale } = await openScale();

    const weightPromise = scale.readWeight();

    await port.expectWrite("W");
    await port.simulateResponse("\x02?\x02\r");
    await expect(weightPromise).resolves.toBe(null);
  });

  test("exposes status bit mapping", () => {
    expect(STATUS_BITS).toEqual({
      0: "SCALE_IN_MOTION",
      1: "OVER_CAPACITY",
      2: "UNDER_ZERO",
      3: "OUTSIDE_ZERO_RANGE",
      4: "CENTER_OF_ZERO",
      5: "NET_WEIGHT",
    });
  });

  test("serial port options match Odoo scale protocol", () => {
    const port = new FakeSerialPort();
    const scale = new WebSerialScale(port as never);
    expect(scale.serialPortOptions).toEqual({ baudRate: 9600, stopBits: 1, parity: "even" });
  });
});
