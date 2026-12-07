declare module 'dockerode' {
  import type { Duplex, Readable, Writable } from 'node:stream';

  export type Exec = {
    start(opts: { hijack: boolean; stdin: boolean }): Promise<Readable>;
    inspect(): Promise<{ ExitCode: number | null }>;
  };

  export type Container = {
    start(): Promise<void>;
    exec(opts: {
      Cmd: readonly string[];
      AttachStdout: boolean;
      AttachStderr: boolean;
    }): Promise<Exec>;
    attach(opts: {
      stream: boolean;
      stdin: boolean;
      stdout: boolean;
      stderr: boolean;
      hijack: boolean;
    }): Promise<Duplex>;
    wait(): Promise<{ StatusCode: number }>;
    remove(opts: { force?: boolean; v?: boolean }): Promise<void>;
  };

  export type Image = {
    inspect(): Promise<{ Id: string }>;
  };

  export type Network = {
    remove(): Promise<void>;
  };

  export default class Docker {
    constructor(opts: { socketPath: string });
    modem: {
      followProgress(
        stream: Readable,
        callback: (err: Error | null, output: unknown) => void,
      ): void;
      demuxStream(stream: Readable, stdout: Writable, stderr: Writable): void;
    };
    pull(image: string): Promise<Readable>;
    buildImage(
      context: { context: string; src: string[] },
      opts: { t: string; dockerfile?: string },
    ): Promise<Readable>;
    getImage(name: string): Image;
    createContainer(opts: Record<string, unknown>): Promise<Container>;
    getContainer(name: string): Container;
    createNetwork(opts: { Name: string }): Promise<Network>;
    getNetwork(name: string): Network;
    pruneVolumes(): Promise<unknown>;
  }
}
