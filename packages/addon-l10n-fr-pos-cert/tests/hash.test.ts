import { expect, test } from 'bun:test';
import { computeOrderHash, newOrderHash } from '../index';

test('computeOrderHash is SHA-256 of previous hash plus canonical string', () => {
  expect(computeOrderHash('', 'abc')).toBe(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
  expect(computeOrderHash('prev', 'abc')).toBe(
    'f1bb5a21f2ea57ded8d41c80abe7466f299f829bffe639bd6c45b0dddb72036b',
  );
});

test('newOrderHash uses the previous order hash when there is a previous order', () => {
  expect(newOrderHash(null, 'abc')).toBe(computeOrderHash('', 'abc'));
  expect(newOrderHash(undefined, 'abc')).toBe(computeOrderHash('', 'abc'));
  expect(newOrderHash({ hash: 'prev' }, 'abc')).toBe(computeOrderHash('prev', 'abc'));
});

test('the hex digest is 64 lowercase characters', () => {
  expect(computeOrderHash('', '')).toMatch(/^[0-9a-f]{64}$/);
});
