import { describe, expect, test } from 'bun:test';

import {
  computeAvatarImageUrl,
  computeCanOpen,
  computeDisplayAvatarCard,
  computeMany2ManySpecification,
  computeMany2OneProps,
  computeMany2OneSpecification,
  computeResourceRelatedFields,
  computeTagProps,
  MANY2MANY_AVATAR_RESOURCE_WIDGETS,
  MANY2ONE_AVATAR_RESOURCE_WIDGETS,
  RESOURCE_ADDITIONAL_CLASSES,
  RESOURCE_FIELD_DEPENDENCIES,
  SEARCH_RESOURCES_PLACEHOLDER,
} from '../index';

describe('many2many avatar resource field', () => {
  test('specification adds resource_type and color', () => {
    const base = { name: {} };
    expect(computeMany2ManySpecification(base)).toEqual({
      name: {},
      resource_type: {},
      color: {},
    });
    expect(base).toEqual({ name: {} });
    expect(computeMany2ManySpecification()).toEqual({ resource_type: {}, color: {} });
  });

  test('related fields append the type selection and the color', () => {
    const base = [{ name: 'display_name', type: 'char' }];
    expect(computeResourceRelatedFields(base)).toEqual([
      ...base,
      {
        name: 'resource_type',
        type: 'selection',
        selection: [
          ['user', 'Human'],
          ['material', 'Material'],
        ],
      },
      { name: 'color', type: 'integer' },
    ]);
    expect(base).toHaveLength(1);
  });

  test('the avatar card opens for a human resource on a large screen only', () => {
    const large = { isSmall: false, relation: 'resource.resource', resourceType: 'user' } as const;
    expect(computeDisplayAvatarCard(large)).toBe(true);
    expect(computeDisplayAvatarCard({ ...large, resourceType: 'material' })).toBe(false);
    expect(computeDisplayAvatarCard({ ...large, relation: 'res.users' })).toBe(false);
    expect(computeDisplayAvatarCard({ ...large, isSmall: true })).toBe(false);
  });

  test('tag image is the resource avatar for humans only', () => {
    expect(
      computeAvatarImageUrl({
        relation: 'resource.resource',
        resId: 3,
        resourceType: 'user',
      }),
    ).toBe('/web/image/resource.resource/3/avatar_128');
    expect(
      computeAvatarImageUrl({
        relation: 'resource.resource',
        resId: 3,
        resourceType: 'material',
      }),
    ).toBeUndefined();
    expect(computeAvatarImageUrl({ relation: 'resource.resource', resId: 3 })).toBeUndefined();
  });

  test('tag props keep the mail props and add color, type and image', () => {
    const base = { onDelete: () => undefined, tooltip: 'Pierre' };
    const props = computeTagProps({
      base,
      relation: 'resource.resource',
      resId: 3,
      data: { color: 4, resource_type: 'user' },
    });
    expect(props).toEqual({
      ...base,
      color: 4,
      type: 'user',
      imageUrl: '/web/image/resource.resource/3/avatar_128',
    });
    expect(props.onDelete).toBe(base.onDelete);
  });

  test('a material tag has a color and type but no image', () => {
    const props = computeTagProps({
      base: {},
      relation: 'resource.resource',
      resId: 5,
      data: { color: 2, resource_type: 'material' },
    });
    expect(props).toEqual({ color: 2, type: 'material', imageUrl: undefined });
    expect('imageUrl' in props).toBe(true);
  });

  test('the card variant searches resources', () => {
    expect(SEARCH_RESOURCES_PLACEHOLDER).toBe('Search resources...');
  });

  test('the many2many widget names are the registry entries', () => {
    expect(MANY2MANY_AVATAR_RESOURCE_WIDGETS).toEqual([
      'many2many_avatar_resource',
      'list.many2many_avatar_resource',
      'card.many2many_avatar_resource',
      'activity.many2many_avatar_resource',
    ]);
  });
});

describe('many2one avatar resource field', () => {
  test('specification adds resource_type only', () => {
    const base = { display_name: {} };
    expect(computeMany2OneSpecification(base)).toEqual({
      display_name: {},
      resource_type: {},
    });
    expect(base).toEqual({ display_name: {} });
  });

  test('m2o props merge the specification and keep the other props', () => {
    expect(computeMany2OneProps({ canOpen: true, specification: { display_name: {} } })).toEqual({
      canOpen: true,
      specification: { display_name: {}, resource_type: {} },
    });
  });

  test('m2o props without a base specification', () => {
    expect(computeMany2OneProps({})).toEqual({ specification: { resource_type: {} } });
  });

  test('field dependencies read display_name and resource_type', () => {
    expect(RESOURCE_FIELD_DEPENDENCIES).toEqual([
      { name: 'display_name', type: 'char' },
      { name: 'resource_type', type: 'selection' },
    ]);
    expect(RESOURCE_ADDITIONAL_CLASSES).toEqual(['o_field_many2one_avatar']);
  });

  test('canOpen honours no_open when present, else the form view', () => {
    expect(computeCanOpen({ options: { no_open: true }, viewType: 'form' })).toBe(false);
    expect(computeCanOpen({ options: { no_open: false }, viewType: 'list' })).toBe(true);
    expect(computeCanOpen({ options: {}, viewType: 'form' })).toBe(true);
    expect(computeCanOpen({ options: {}, viewType: 'list' })).toBe(false);
    expect(computeCanOpen({ viewType: 'kanban' })).toBe(false);
  });

  test('the many2one widget names are the registry entries', () => {
    expect(MANY2ONE_AVATAR_RESOURCE_WIDGETS).toEqual([
      'many2one_avatar_resource',
      'card.many2one_avatar_resource',
    ]);
  });
});
