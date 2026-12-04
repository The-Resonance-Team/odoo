import { Client } from 'pg';
import { createDockerodeEngine } from './dockerode-engine';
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
import {
  prepareGateDatabases,
  systemClock,
  waitForGatePostgres,
  type PostgresAdmin,
} from './gate-postgres';

function flag(argv: readonly string[], name: string): string {
  const index = argv.indexOf(name);
  const value = index >= 0 ? argv[index + 1] : undefined;
  if (!value || value.startsWith('--')) throw new Error(`${name} is required`);
  return value;
}

function engine(): EngineClient {
  return createDockerodeEngine(process.env.DOCKER_HOST);
}

function pgAdmin(port: number): PostgresAdmin {
  return {
    async query(database, sql) {
      const client = new Client({
        host: '127.0.0.1',
        port,
        user: 'odoo',
        password: 'odoo',
        database,
      });
      await client.connect();
      try {
        const result = await client.query(sql);
        return result.rows;
      } finally {
        await client.end();
      }
    },
  };
}

async function main(argv: readonly string[]): Promise<number> {
  const [command, ...rest] = argv;
  switch (command) {
    case 'gate-start':
      await startPublishedPostgres(engine(), {
        name: flag(rest, '--name'),
        image: flag(rest, '--image'),
        hostPort: Number(flag(rest, '--port')),
      });
      return 0;
    case 'gate-ready': {
      const port = Number(flag(rest, '--port'));
      const db = pgAdmin(port);
      await waitForGatePostgres(db, systemClock);
      const version = await prepareGateDatabases(db);
      process.stdout.write(`postgres server_version: ${version}\n`);
      return 0;
    }
    case 'gate-cleanup':
      await cleanupGate(engine(), flag(rest, '--name'), process.env.GATE_KEEP === '1');
      return 0;
    case 'capture-image': {
      const id = await ensureCaptureImage(engine(), {
        tag: flag(rest, '--tag'),
        context: flag(rest, '--context'),
        rebuild: rest.includes('--rebuild'),
      });
      process.stdout.write(`${id}\n`);
      return 0;
    }
    case 'capture-network':
      await engine().createNetwork(flag(rest, '--name'));
      return 0;
    case 'capture-pg-start':
      await startCaptureDatabase(engine(), {
        name: flag(rest, '--name'),
        image: flag(rest, '--image'),
        network: flag(rest, '--network'),
        password: process.env.CAPTURE_PG_PASSWORD ?? '',
      });
      return 0;
    case 'capture-pg-ready':
      await waitForCaptureDatabase(engine(), flag(rest, '--name'), systemClock);
      return 0;
    case 'capture-run': {
      const separator = rest.indexOf('--');
      if (separator < 0) throw new Error('capture-run needs a command after --');
      return runCaptureCommand(engine(), {
        image: flag(rest, '--image'),
        network: flag(rest, '--network'),
        user: flag(rest, '--user'),
        mountSource: flag(rest, '--mount'),
        command: rest.slice(separator + 1),
        env: ['PYTHONDONTWRITEBYTECODE=1', 'HOME=/tmp'],
        stdin: process.stdin,
        stdout: process.stdout,
        stderr: process.stderr,
      });
    }
    case 'capture-cleanup':
      await cleanupCapture(engine(), flag(rest, '--container'), flag(rest, '--network'));
      return 0;
    default:
      throw new Error('unknown engine command');
  }
}

if (import.meta.main) {
  main(process.argv.slice(2))
    .then((status) => process.exit(status))
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'engine command failed';
      process.stderr.write(`${message}\n`);
      process.exit(1);
    });
}
