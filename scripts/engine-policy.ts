import type { Readable, Writable } from 'node:stream';
import type { Clock } from './gate-postgres';

export type PublishedPostgres = {
  name: string;
  image: string;
  hostPort: number;
};

export type CapturePostgres = {
  name: string;
  image: string;
  network: string;
  password: string;
};

export type AttachedRun = {
  image: string;
  network: string;
  user: string;
  mountSource: string;
  command: string[];
  env: string[];
  stdin: Readable;
  stdout: Writable;
  stderr: Writable;
};

/** Engine API operations. Tests pass a fake; the Docker adapter is the production client. */
export interface EngineClient {
  pull(image: string): Promise<void>;
  imageId(reference: string): Promise<string | null>;
  build(context: string, tag: string): Promise<void>;
  createNetwork(name: string): Promise<void>;
  removeNetwork(name: string): Promise<void>;
  createPublishedPostgres(spec: PublishedPostgres): Promise<void>;
  createCapturePostgres(spec: CapturePostgres): Promise<void>;
  removeContainer(name: string): Promise<void>;
  pruneAnonymousVolumes(): Promise<void>;
  execStatus(container: string, command: readonly string[]): Promise<number>;
  runAttached(spec: AttachedRun): Promise<number>;
}

export async function startPublishedPostgres(
  engine: EngineClient,
  spec: PublishedPostgres,
): Promise<void> {
  if (spec.hostPort < 1 || spec.hostPort > 65535) throw new Error('gate port is invalid');
  if (!(await engine.imageId(spec.image))) await engine.pull(spec.image);
  await engine.createPublishedPostgres(spec);
}

export async function cleanupGate(
  engine: EngineClient,
  name: string,
  keep: boolean,
): Promise<void> {
  if (keep) return;
  try {
    await engine.removeContainer(name);
  } catch {
    // The container may already be gone. Prune still runs.
  }
  try {
    await engine.pruneAnonymousVolumes();
  } catch {
    // Matching `docker volume prune` failure, which the shell ignored.
  }
}

export async function ensureCaptureImage(
  engine: EngineClient,
  spec: { tag: string; context: string; rebuild: boolean },
): Promise<string> {
  if (!spec.rebuild) {
    const existing = await engine.imageId(spec.tag);
    if (existing) return existing;
  }
  await engine.build(spec.context, spec.tag);
  const built = await engine.imageId(spec.tag);
  if (!built) throw new Error('capture image is missing after build');
  return built;
}

export async function startCaptureDatabase(
  engine: EngineClient,
  spec: CapturePostgres,
): Promise<void> {
  if (!spec.password) throw new Error('capture database password is missing');
  if (!(await engine.imageId(spec.image))) await engine.pull(spec.image);
  await engine.createCapturePostgres(spec);
}

export async function waitForCaptureDatabase(
  engine: EngineClient,
  name: string,
  clock: Clock,
): Promise<void> {
  // Sequential on purpose: each probe waits for the previous one to fail.
  let ready = false;
  while (!ready) {
    // oxlint-disable-next-line no-await-in-loop
    ready = (await engine.execStatus(name, ['pg_isready', '-U', 'odoo'])) === 0;
    if (!ready) {
      // oxlint-disable-next-line no-await-in-loop
      await clock.sleep(1000);
    }
  }
  await clock.sleep(3000);
}

export async function runCaptureCommand(engine: EngineClient, spec: AttachedRun): Promise<number> {
  return engine.runAttached(spec);
}

export async function cleanupCapture(
  engine: EngineClient,
  container: string,
  network: string,
): Promise<void> {
  try {
    await engine.removeContainer(container);
  } catch {
    // Already removed.
  }
  try {
    await engine.removeNetwork(network);
  } catch {
    // Already removed.
  }
}
