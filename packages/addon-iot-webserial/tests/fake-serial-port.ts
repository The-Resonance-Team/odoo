import { expect } from "bun:test";

export class FakeSerialPort {
  isOpen = false;
  options: unknown = null;
  dataPending: PromiseWithResolvers<string> = Promise.withResolvers<string>();
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  writeBuffer = "";
  connected = true;

  constructor() {
    this.readable = new ReadableStream<Uint8Array>({
      pull: async (controller) => {
        const message = await this.dataPending.promise;
        controller.enqueue(new TextEncoder().encode(message));
        this.dataPending = Promise.withResolvers<string>();
      },
    });
    this.writable = new WritableStream<Uint8Array>({
      write: (chunk) => {
        this.writeBuffer += new TextDecoder().decode(chunk);
      },
    });
  }

  async simulateResponse(response: string): Promise<void> {
    this.dataPending.resolve(response);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  async expectWrite(expectedMessage: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(this.writeBuffer.startsWith(expectedMessage)).toBe(true);
    this.writeBuffer = this.writeBuffer.slice(expectedMessage.length);
  }

  async open(options: unknown): Promise<void> {
    this.options = options;
    this.isOpen = true;
  }

  async close(): Promise<void> {
    this.isOpen = false;
  }
}
