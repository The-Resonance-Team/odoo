import { Readable, Writable } from 'node:stream';
import Docker from 'dockerode';
import { localSocketPath } from './docker-host';
import type {
  AttachedRun,
  CapturePostgres,
  EngineClient,
  PublishedPostgres,
} from './engine-policy';

const sink = new Writable({
  write(_chunk, _encoding, callback) {
    callback();
  },
});

export function createDockerodeEngine(dockerHost: string | undefined): EngineClient {
  return adapt(new Docker({ socketPath: localSocketPath(dockerHost) }));
}

function adapt(docker: Docker): EngineClient {
  return {
    async pull(image) {
      await follow(docker, await docker.pull(image));
    },
    async imageId(reference) {
      try {
        const inspected = await docker.getImage(reference).inspect();
        return inspected.Id;
      } catch (error) {
        if (statusCode(error) === 404) return null;
        throw error;
      }
    },
    async build(context, tag) {
      await follow(
        docker,
        await docker.buildImage({ context, src: ['.'] }, { t: tag, dockerfile: 'Dockerfile' }),
      );
    },
    async createNetwork(name) {
      await docker.createNetwork({ Name: name });
    },
    async removeNetwork(name) {
      await docker.getNetwork(name).remove();
    },
    async createPublishedPostgres(spec) {
      await createPostgres(docker, spec, publishedHost(spec));
    },
    async createCapturePostgres(spec) {
      await createPostgres(docker, spec, { NetworkMode: spec.network });
    },
    async removeContainer(name) {
      await docker.getContainer(name).remove({ force: true, v: true });
    },
    async pruneAnonymousVolumes() {
      await docker.pruneVolumes();
    },
    execStatus(container, command) {
      return execStatus(docker, container, command);
    },
    runAttached(spec) {
      return runAttached(docker, spec);
    },
  };
}

function publishedHost(spec: PublishedPostgres): Record<string, unknown> {
  return {
    PortBindings: {
      '5432/tcp': [{ HostIp: '127.0.0.1', HostPort: String(spec.hostPort) }],
    },
  };
}

async function createPostgres(
  docker: Docker,
  spec: PublishedPostgres | CapturePostgres,
  hostConfig: Record<string, unknown>,
): Promise<void> {
  const password = 'password' in spec ? spec.password : 'odoo';
  const container = await docker.createContainer({
    name: spec.name,
    Image: spec.image,
    Env: ['POSTGRES_USER=odoo', `POSTGRES_PASSWORD=${password}`, 'POSTGRES_DB=postgres'],
    HostConfig: hostConfig,
  });
  await container.start();
}

async function execStatus(
  docker: Docker,
  name: string,
  command: readonly string[],
): Promise<number> {
  const exec = await docker.getContainer(name).exec({
    Cmd: command,
    AttachStdout: true,
    AttachStderr: true,
  });
  const stream = await exec.start({ hijack: true, stdin: false });
  docker.modem.demuxStream(stream, sink, sink);
  await finished(stream);
  const inspected = await exec.inspect();
  return inspected.ExitCode ?? 1;
}

async function runAttached(docker: Docker, spec: AttachedRun): Promise<number> {
  const container = await docker.createContainer({
    Image: spec.image,
    Cmd: spec.command,
    Env: spec.env,
    User: spec.user,
    AttachStdin: true,
    AttachStdout: true,
    AttachStderr: true,
    OpenStdin: true,
    StdinOnce: true,
    Tty: false,
    HostConfig: {
      NetworkMode: spec.network,
      Binds: [`${spec.mountSource}:/odoo:ro`],
    },
  });
  await container.start();
  try {
    const stream = await container.attach({
      stream: true,
      stdin: true,
      stdout: true,
      stderr: true,
      hijack: true,
    });
    docker.modem.demuxStream(stream, spec.stdout, spec.stderr);
    spec.stdin.pipe(stream);
    const result = await container.wait();
    return result.StatusCode;
  } finally {
    await container.remove({ force: true }).catch(() => undefined);
  }
}

function follow(docker: Docker, stream: Readable): Promise<void> {
  return new Promise((resolve, reject) => {
    docker.modem.followProgress(stream, (err) => (err ? reject(err) : resolve()));
  });
}

function finished(stream: Readable): Promise<void> {
  return new Promise((resolve, reject) => {
    stream.on('end', () => resolve());
    stream.on('error', reject);
  });
}

function statusCode(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'statusCode' in error) {
    const code = error.statusCode;
    return typeof code === 'number' ? code : undefined;
  }
  return undefined;
}
