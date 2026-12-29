import { describe, expect, test } from 'bun:test';

import { READ_TIMEOUT_MS, WebSerialDevice, openWebSerialDevice } from '../index';
import { FakeSerialPort } from './fake-serial-port';

class FakeDevice extends WebSerialDevice {
  get serialPortOptions() {
    return { baudRate: 9600 as const };
  }

  override async supported(): Promise<boolean> {
    return true;
  }
}

class UnsupportedDevice extends WebSerialDevice {
  get serialPortOptions() {
    return { baudRate: 9600 as const };
  }
}

describe('WebSerialDevice (Odoo 20 iot_webserial)', () => {
  test('opens serial port', async () => {
    const port = new FakeSerialPort();
    const device = new FakeDevice(port as never);

    await device.open();

    expect(port.isOpen).toBe(true);
    expect((port.options as { baudRate: number }).baudRate).toBe(9600);
  });

  test('closes serial port when supported() is false', async () => {
    const port = new FakeSerialPort();
    const device = new UnsupportedDevice(port as never);

    const opened = await device.open();

    expect(opened).toBe(false);
    expect(port.isOpen).toBe(false);
  });

  test('writes to serial port', async () => {
    const port = new FakeSerialPort();
    const device = new FakeDevice(port as never);

    await device.open();
    await device.write('hello');

    await port.expectWrite('hello');
  });

  test('reads from serial port until a terminator', async () => {
    const port = new FakeSerialPort();
    const device = new FakeDevice(port as never);
    await device.open();

    let readPending = true;
    const readPromise = device.readUntil('world').then((result) => {
      readPending = false;
      return result;
    });

    expect(readPending).toBe(true);
    await port.simulateResponse('hello');
    expect(readPending).toBe(true);
    await port.simulateResponse(' world');
    expect(readPending).toBe(false);
    await expect(readPromise).resolves.toBe('hello world');
  });

  test('write throws when disconnected', async () => {
    const port = new FakeSerialPort();
    // not opened: no writable stream on our shape? Fake has writable; simulate missing writable
    const noWritable = {
      ...port,
      writable: null,
      readable: port.readable,
      open: port.open.bind(port),
      close: port.close.bind(port),
    };
    const d = new FakeDevice(noWritable as never);
    await expect(d.write('x')).rejects.toThrow('The device has been disconnected');
  });

  test('readUntil throws when disconnected', async () => {
    const port = new FakeSerialPort();
    const noReadable = {
      ...port,
      readable: null,
      writable: port.writable,
      open: port.open.bind(port),
      close: port.close.bind(port),
    };
    const d = new FakeDevice(noReadable as never);
    await expect(d.readUntil('\r')).rejects.toThrow('The device has been disconnected');
  });

  test('exposes the Odoo read timeout constant', () => {
    expect(READ_TIMEOUT_MS).toBe(1000);
  });
});

describe('openWebSerialDevice (Odoo 20 iot_webserial)', () => {
  test('returns null when no serial navigator is available', async () => {
    const result = await openWebSerialDevice(FakeDevice, null);
    expect(result).toBeNull();
  });

  test('returns null when no connected allowed port opens as supported', async () => {
    class NeverSupported extends WebSerialDevice {
      get serialPortOptions() {
        return { baudRate: 9600 as const };
      }
      override async supported() {
        return false;
      }
    }
    const port = new FakeSerialPort();
    port.connected = true;
    const nav = { getPorts: async () => [port as never] };
    const result = await openWebSerialDevice(NeverSupported, nav);
    expect(result).toBeNull();
    expect(port.isOpen).toBe(false);
  });

  test('returns first connected supported device', async () => {
    const disconnected = new FakeSerialPort();
    disconnected.connected = false;
    const connected = new FakeSerialPort();
    connected.connected = true;
    const nav = { getPorts: async () => [disconnected as never, connected as never] };

    const result = await openWebSerialDevice(FakeDevice, nav);

    expect(result).toBeInstanceOf(FakeDevice);
    expect(connected.isOpen).toBe(true);
    expect(disconnected.isOpen).toBe(false);
  });
});
