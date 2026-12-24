import { describe, expect, test } from 'bun:test';

import {
  computeResourceDisplayKind,
  isResourceType,
  RESOURCE_MODEL,
  RESOURCE_TYPE_DEFAULT,
  RESOURCE_TYPE_SELECTION,
  RESOURCE_USER_MODEL,
  resourceTypeLabel,
} from '../index';

describe('resource type values', () => {
  test('selection mirrors resource.resource', () => {
    expect(RESOURCE_TYPE_SELECTION).toEqual([
      ['user', 'Human'],
      ['material', 'Material'],
    ]);
    expect(RESOURCE_MODEL).toBe('resource.resource');
    expect(RESOURCE_USER_MODEL).toBe('res.users');
  });

  test('the resource model defaults to a human resource', () => {
    // resource_resource_model.js: `resource_type = "user"`.
    expect(RESOURCE_TYPE_DEFAULT).toBe('user');
    expect(RESOURCE_TYPE_SELECTION.map(([value]) => value)).toContain(RESOURCE_TYPE_DEFAULT);
  });

  test('isResourceType accepts the two selection values only', () => {
    expect(isResourceType('user')).toBe(true);
    expect(isResourceType('material')).toBe(true);
    for (const value of [false, undefined, null, '', 'other']) {
      expect(isResourceType(value)).toBe(false);
    }
  });

  test('resourceTypeLabel returns the English label', () => {
    expect(resourceTypeLabel('user')).toBe('Human');
    expect(resourceTypeLabel('material')).toBe('Material');
  });

  test('material resources render the build icon, humans the avatar', () => {
    // resource_mail tests: "'build' icon should be used instead of avatar".
    expect(computeResourceDisplayKind('material')).toBe('material');
    expect(computeResourceDisplayKind('user')).toBe('avatar');
    expect(computeResourceDisplayKind(false)).toBe('none');
    expect(computeResourceDisplayKind(undefined)).toBe('none');
  });
});
