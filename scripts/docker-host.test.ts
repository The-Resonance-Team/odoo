import { describe, expect, test } from 'bun:test';
import { localSocketPath } from './docker-host';
import { createDockerodeEngine } from './dockerode-engine';

describe('local Docker socket', () => {
  test('an unset host is the default local socket', () => {
    expect(localSocketPath(undefined)).toBe('/var/run/docker.sock');
  });

  test('a unix socket host is accepted', () => {
    expect(localSocketPath('unix:///run/docker.sock')).toBe('/run/docker.sock');
  });

  test('a non-unix host is refused', () => {
    expect(() => localSocketPath('tcp://127.0.0.1:2375')).toThrow(/local unix socket/);
  });

  test('the engine client refuses a non-unix host before use', () => {
    expect(() => createDockerodeEngine('tcp://127.0.0.1:2375')).toThrow(/local unix socket/);
  });
});
