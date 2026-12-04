import { expect, test } from 'bun:test';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ID = 'a'.repeat(64);
const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url));
const PROJECT_ROOT = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\/$/, '');
const DOCKER = `#!/bin/sh
d=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
printf '%s\\n' "$*" >> "$d/log"
case "$1" in
  context) if [ "$2" = "show" ]; then echo default; else echo unix:///var/run/docker.sock; fi ;;
  info) ;;
  run)
    for a in "$@"; do
      case "$a" in odoo.migration.run=*) printf '%s' "\${a#odoo.migration.run=}" > "$d/label" ;; esac
      case "$a" in type=bind,source=*,target=/fixture)
        p="\${a#type=bind,source=}"; p="\${p%,target=/fixture}"
        printf '%s' "$p" > "$d/socketdir"
        stat -c '%a' "$(dirname "$p")" > "$d/parent-mode" ;;
        type=bind,source=*,target=/fixture-bun,readonly*)
          p="\${a#type=bind,source=}"; printf '%s' "\${p%,target=/fixture-bun,readonly*}" > "$d/bun" ;;
        type=bind,source=*,target=*,readonly*)
          p="\${a#type=bind,source=}"; printf '%s' "\${p%%,target=*}" > "$d/project" ;;
      esac
    done
    echo ${ID} ;;
  inspect)
    case "$4" in
      *json*Mounts*)
        printf '[{"Type":"bind","Source":"%s","Destination":"%s","RW":false,"Propagation":"rprivate"},{"Type":"bind","Source":"%s","Destination":"/fixture-bun","RW":false,"Propagation":"rprivate"}]\\n' "$(cat "$d/project")" "$(cat "$d/project")" "$(cat "$d/bun")" ;;
      *Mounts*) printf '%s|bind|true\\n' "$(cat "$d/socketdir")" ;;
      *NetworkMode*) echo none ;;
      *) printf '%s|%s\\n' ${ID} "$(cat "$d/label")" ;;
    esac ;;
  port) printf '127.0.0.1:%s\\n' "$(cat "$d/port")" ;;
  exec) if [ "$3" = "cat" ]; then echo postgres; fi ;;
  rm) ;;
  *) exit 1 ;;
esac`;

test('a rebound port cannot receive bootstrap database writes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'odoo-foreign-socket-'));
  const writes: string[] = [];
  let connections = 0;
  const server = createServer((socket) => {
    connections += 1;
    let startup = true;
    let buffer = Buffer.alloc(0);
    socket.on('error', () => {});
    socket.on('data', (data) => {
      buffer = Buffer.concat([buffer, typeof data === 'string' ? Buffer.from(data) : data]);
      while (buffer.length >= (startup ? 4 : 5)) {
        const size = buffer.readInt32BE(startup ? 0 : 1);
        const total = size + (startup ? 0 : 1);
        if (buffer.length < total) break;
        const message = buffer.subarray(0, total);
        buffer = buffer.subarray(total);
        if (startup) {
          if (size === 8 && message.readInt32BE(4) === 80877103) {
            socket.write('N');
          } else {
            startup = false;
            socket.write(Buffer.from('5200000008000000005a0000000549', 'hex'));
          }
        } else {
          const text = message.toString('utf8');
          if (/CREATE DATABASE/i.test(text)) {
            writes.push('CREATE DATABASE');
            socket.destroy();
            return;
          }
          const responses: Record<string, string> = {
            P: '3100000004',
            B: '3200000004',
            D: '6e00000004',
            S: '5a0000000549',
          };
          const response = responses[String.fromCharCode(message[0] ?? 0)];
          if (response) socket.write(Buffer.from(response, 'hex'));
        }
      }
    });
  });
  try {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('fake socket did not bind');
    writeFileSync(join(dir, 'port'), String(address.port));
    writeFileSync(join(dir, 'docker'), DOCKER, { mode: 0o755 });
    writeFileSync(join(dir, 'bun'), '#!/bin/sh\ntouch "$(dirname "$0")/wrong-bun"\nexit 1\n', {
      mode: 0o755,
    });
    const child = Bun.spawn(
      [
        process.execPath,
        '--no-env-file',
        '-e',
        `const fixture = await import('@odoo/pkg-db/migration-fixture');
         try { await fixture.createMigrationFixture(); } catch {}`,
      ],
      {
        cwd: PACKAGE_ROOT,
        env: {
          HOME: process.env.HOME ?? '',
          PATH: `${dir}:${process.env.PATH ?? ''}`,
          TMPDIR: process.env.TMPDIR ?? tmpdir(),
        },
        stdout: 'ignore',
        stderr: 'ignore',
      },
    );
    await child.exited;
    const log = readFileSync(join(dir, 'log'), 'utf8');
    const run = log.split('\n').find((line) => line.startsWith('run '));
    expect(run).toContain('--network none');
    expect(run).not.toContain(' -p ');
    expect(run).toContain('unix_socket_directories=/fixture/socket,/var/run/postgresql');
    expect(run).toContain(`source=${realpathSync(process.execPath)},target=/fixture-bun,readonly`);
    expect(run).toContain(`source=${PROJECT_ROOT},target=${PROJECT_ROOT},readonly`);
    expect(log).toContain(`exec ${ID} createdb`);
    expect(log).toMatch(/^exec .*\/fixture-bun --no-env-file .*prisma.* migrate deploy$/m);
    expect(existsSync(join(dir, 'wrong-bun'))).toBe(false);
    expect(existsSync(join(dir, 'parent-mode'))).toBe(true);
    expect(readFileSync(join(dir, 'parent-mode'), 'utf8').trim()).toBe('700');
    expect(connections).toBe(0);
    expect(writes).toEqual([]);
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 15_000);
