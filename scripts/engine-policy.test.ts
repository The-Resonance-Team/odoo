import { describe, expect, test } from 'bun:test';
import { PassThrough } from 'node:stream';
import {
  cleanupCapture,
  cleanupGate,
  ensureCaptureImage,
  runCaptureCommand,
  startCaptureDatabase,
  startPublishedPostgres,
  waitForCaptureDatabase,
  type EngineClient,
} from './engine-policy';

function fakeEngine(overrides: Partial<EngineClient> = {}): EngineClient & {
  calls: string[];
} {
  const calls: string[] = [];
  const engine: EngineClient & { calls: string[] } = {
    calls,
    async pull(image) {
      calls.push(`pull ${image}`);
    },
    async imageId(reference) {
      calls.push(`image ${reference}`);
      return 'sha256:present';
    },
    async build(context, tag) {
      calls.push(`build ${context} ${tag}`);
    },
    async createNetwork(name) {
      calls.push(`network ${name}`);
    },
    async removeNetwork(name) {
      calls.push(`rm-network ${name}`);
    },
    async createPublishedPostgres(spec) {
      calls.push(`published ${spec.name} ${spec.image} ${spec.hostPort}`);
    },
    async createCapturePostgres(spec) {
      calls.push(`capture-pg ${spec.name} ${spec.network} ${spec.password}`);
    },
    async removeContainer(name) {
      calls.push(`rm ${name}`);
    },
    async pruneAnonymousVolumes() {
      calls.push('prune');
    },
    async execStatus(container, command) {
      calls.push(`exec ${container} ${command.join(' ')}`);
      return 0;
    },
    async runAttached(spec) {
      calls.push(`run ${spec.image} ${spec.command.join(' ')}`);
      spec.stdout.write('{"ok":true}\n');
      spec.stderr.write('warn\n');
      return 0;
    },
    ...overrides,
  };
  return engine;
}

describe('engine policy', () => {
  test('starts a published gate database without publishing a remote host', async () => {
    const engine = fakeEngine({
      async imageId() {
        return null;
      },
    });

    await startPublishedPostgres(engine, { name: 'gate', image: 'postgres:19', hostPort: 5434 });

    expect(engine.calls).toEqual(['pull postgres:19', 'published gate postgres:19 5434']);
  });

  test('keeps the gate container when asked, otherwise removes it and prunes anonymous volumes', async () => {
    const kept = fakeEngine();
    await cleanupGate(kept, 'gate', true);
    expect(kept.calls).toEqual([]);

    const removed = fakeEngine();
    await cleanupGate(removed, 'gate', false);
    expect(removed.calls).toEqual(['rm gate', 'prune']);
  });

  test('prunes anonymous volumes even when container removal fails', async () => {
    const engine = fakeEngine({
      async removeContainer() {
        throw new Error('already gone');
      },
    });

    await cleanupGate(engine, 'gate', false);

    expect(engine.calls).toEqual(['prune']);
  });

  test('reuses a capture image unless rebuild is requested', async () => {
    const engine = fakeEngine();
    await expect(
      ensureCaptureImage(engine, {
        tag: 'pkg-tax-capture:abc',
        context: '/tmp/ctx',
        rebuild: false,
      }),
    ).resolves.toBe('sha256:present');
    expect(engine.calls).toEqual(['image pkg-tax-capture:abc']);

    const rebuilt = fakeEngine();
    await ensureCaptureImage(rebuilt, {
      tag: 'pkg-tax-capture:abc',
      context: '/tmp/ctx',
      rebuild: true,
    });
    expect(rebuilt.calls[0]).toBe('build /tmp/ctx pkg-tax-capture:abc');
  });

  test('does not publish the capture database and waits for pg_isready plus three seconds', async () => {
    const delays: number[] = [];
    let ready = false;
    const engine = fakeEngine({
      async execStatus() {
        ready = !ready;
        return ready ? 1 : 0;
      },
    });

    await startCaptureDatabase(engine, {
      name: 'pg',
      image: 'postgres@sha256:abc',
      network: 'net',
      password: 'secret',
    });
    await waitForCaptureDatabase(engine, 'pg', {
      async sleep(ms) {
        delays.push(ms);
      },
    });

    expect(engine.calls).toContain('capture-pg pg net secret');
    expect(engine.calls.filter((call) => call.startsWith('published'))).toEqual([]);
    expect(delays).toEqual([1000, 3000]);
  });

  test('forwards capture stdin and keeps stdout separate from stderr', async () => {
    const stdout = new PassThrough();
    const stderr = new PassThrough();
    const engine = fakeEngine();
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    stdout.on('data', (chunk: Buffer) => out.push(chunk));
    stderr.on('data', (chunk: Buffer) => err.push(chunk));

    const status = await runCaptureCommand(engine, {
      image: 'pkg-tax-capture:abc',
      network: 'net',
      user: '1:1',
      mountSource: '/odoo',
      command: ['python', '/odoo/odoo-bin', 'shell'],
      env: ['HOME=/tmp'],
      stdin: new PassThrough(),
      stdout,
      stderr,
    });

    expect(status).toBe(0);
    expect(Buffer.concat(out).toString()).toBe('{"ok":true}\n');
    expect(Buffer.concat(err).toString()).toBe('warn\n');
  });

  test('removes the capture container and network and does not prune volumes', async () => {
    const engine = fakeEngine();
    await cleanupCapture(engine, 'pg', 'net');
    expect(engine.calls).toEqual(['rm pg', 'rm-network net']);
  });
});
