import { test, expect } from 'bun:test';
import { CRM_TAG_COLOR_MIN, CRM_TAG_COLOR_MAX, computeTagDefaultColor } from '../index';

test('tag default color bounds', () => {
  expect(CRM_TAG_COLOR_MIN).toBe(1);
  expect(CRM_TAG_COLOR_MAX).toBe(11);
  expect(computeTagDefaultColor(0)).toBe(1);
  expect(computeTagDefaultColor(0.9999)).toBe(11);
});
