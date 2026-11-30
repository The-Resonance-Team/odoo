import { expect, test } from 'bun:test';
import { dockerEnv, dockerOutput, dockerStatus } from './fixture-server';

type Exec = (
  args: ReadonlyArray<string>,
  options: { encoding: 'utf8'; env: Record<string, string> },
) => { status: number | null; stdout: string };

test('docker child environment is an explicit allowlist', () => {
  process.env.AMBIENT_DOCKER_TOKEN = 'ambient-token-DO-NOT-PRINT';
  try {
    const env = dockerEnv();
    expect(Object.keys(env).sort()).toEqual(['HOME', 'PATH']);
    expect(env).not.toHaveProperty('AMBIENT_DOCKER_TOKEN');
  } finally {
    delete process.env.AMBIENT_DOCKER_TOKEN;
  }
});

test('the actual docker helpers pass the allowlist to every child', () => {
  const calls: Array<{
    args: ReadonlyArray<string>;
    env: Record<string, string>;
  }> = [];
  const exec: Exec = (args, options) => {
    calls.push({ args, env: options.env });
    return { status: 0, stdout: 'ok\n' };
  };
  expect(dockerOutput(['info'], exec)).toBe('ok');
  expect(dockerStatus(['exec', 'abc', 'pg_isready', '-U', 'postgres'], exec)).toBe(0);
  expect(calls.map((call) => call.args[0])).toEqual(['info', 'exec']);
  for (const call of calls) {
    expect(Object.keys(call.env).sort()).toEqual(['HOME', 'PATH']);
    expect(call.env).not.toHaveProperty('AMBIENT_DOCKER_TOKEN');
  }
});

test('docker helper fails closed on a non-zero status', () => {
  const exec: Exec = () => ({ status: 1, stdout: '' });
  expect(() => dockerOutput(['run'], exec)).toThrow(/docker run failed/);
});
