/** Unix socket directory isolated from other local users. */
import { chmodSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MigrationOwnershipError } from './errors';
import { docker, verifyRuntimeMounts } from './fixture-docker';

export interface FixtureSocket {
  readonly root: string;
  readonly shared: string;
  readonly host: string;
  readonly device: number;
  readonly inode: number;
  readonly sharedInode: number;
  readonly hostInode: number;
}

export function createFixtureSocket(): FixtureSocket {
  if (process.platform !== 'linux' || !process.getuid) {
    throw new MigrationOwnershipError('fixture Unix sockets require a local Linux host');
  }
  // A TMPDIR that does not exist yet (a fresh runner) would make mkdtemp fail.
  const tempRoot = tmpdir();
  mkdirSync(tempRoot, { recursive: true });
  const root = realpathSync(mkdtempSync(join(tempRoot, 'odoo-pg-')));
  const shared = join(root, 'shared');
  const host = join(shared, 'socket');
  try {
    if (/[,:\r\n]/.test(root) || Buffer.byteLength(join(host, '.s.PGSQL.5432')) > 107) {
      throw new MigrationOwnershipError('fixture socket path is not supported');
    }
    mkdirSync(shared, { mode: 0o777 });
    mkdirSync(host, { mode: 0o777 });
    chmodSync(shared, 0o777);
    chmodSync(host, 0o777);
    const stat = lstatSync(root);
    if (!stat.isDirectory() || stat.uid !== process.getuid() || (stat.mode & 0o777) !== 0o700) {
      throw new MigrationOwnershipError('fixture socket directory is not private');
    }
    return {
      root,
      shared,
      host,
      device: stat.dev,
      inode: stat.ino,
      sharedInode: lstatSync(shared).ino,
      hostInode: lstatSync(host).ino,
    };
  } catch (error) {
    try {
      rmSync(root, { recursive: true, force: true });
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        `fixture socket setup and cleanup failed; directory ${root}`,
        { cause: cleanupError },
      );
    }
    throw error;
  }
}

export function verifySocket(socket: FixtureSocket, containerId: string): void {
  const stat = lstatSync(socket.root);
  const shared = lstatSync(socket.shared);
  const host = lstatSync(socket.host);
  if (
    !stat.isDirectory() ||
    stat.uid !== process.getuid?.() ||
    (stat.mode & 0o777) !== 0o700 ||
    stat.dev !== socket.device ||
    stat.ino !== socket.inode ||
    !shared.isDirectory() ||
    shared.ino !== socket.sharedInode ||
    !host.isDirectory() ||
    host.ino !== socket.hostInode
  ) {
    throw new MigrationOwnershipError('fixture socket directory is not owned');
  }
  const mounted = docker([
    'inspect',
    containerId,
    '--format',
    '{{range .Mounts}}{{if eq .Destination "/fixture"}}{{.Source}}|{{.Type}}|{{.RW}}{{end}}{{end}}',
  ]);
  if (mounted !== `${socket.shared}|bind|true`) {
    throw new MigrationOwnershipError('fixture socket mount changed');
  }
  if (docker(['inspect', containerId, '--format', '{{.HostConfig.NetworkMode}}']) !== 'none') {
    throw new MigrationOwnershipError('fixture network is not isolated');
  }
  verifyRuntimeMounts(containerId);
}

export function removeFixtureSocket(socket: FixtureSocket): void {
  const stat = lstatSync(socket.root);
  if (
    !stat.isDirectory() ||
    stat.uid !== process.getuid?.() ||
    stat.dev !== socket.device ||
    stat.ino !== socket.inode
  ) {
    throw new MigrationOwnershipError(
      `fixture socket directory changed before cleanup; directory ${socket.root}`,
    );
  }
  rmSync(socket.root, { recursive: true });
}
