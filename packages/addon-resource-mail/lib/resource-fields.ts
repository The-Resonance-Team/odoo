// Pure field descriptions of the resource_mail avatar widgets.
// Source: odoo-old/addons/resource_mail/static/src/views/fields/
// many2many_avatar_resource/many2many_avatar_resource_field.js and
// many2one_avatar_resource/{many2one,kanban_many2one}_avatar_resource_field.js
// (pinned 67611077d3ee).

import { RESOURCE_MODEL, RESOURCE_TYPE_SELECTION, type ResourceType } from './resource-type';

/** A web client field specification: field name to descriptor. */
export type FieldSpecification = Readonly<Record<string, unknown>>;

/** A related field added to a x2many field description. */
export interface RelatedFieldInfo {
  readonly name: string;
  readonly type: string;
  readonly selection?: readonly (readonly [string, string])[];
  readonly relation?: string;
}

/** A field the widget reads from the record. */
export interface FieldDependency {
  readonly name: string;
  readonly type: string;
}

export interface M2OProps {
  readonly specification?: FieldSpecification;
  readonly [key: string]: unknown;
}

/** `specification` of the many2many resource field: type and color are read too. */
export function computeMany2ManySpecification(base: FieldSpecification = {}): FieldSpecification {
  return { ...base, resource_type: {}, color: {} };
}

/** `specification` of both many2one resource fields: the type is read too. */
export function computeMany2OneSpecification(base: FieldSpecification = {}): FieldSpecification {
  return { ...base, resource_type: {} };
}

/** `m2oProps` of the many2one fields: the base props with the resource type specification. */
export function computeMany2OneProps<TProps extends M2OProps>(
  base: TProps,
): TProps & { readonly specification: FieldSpecification } {
  return { ...base, specification: computeMany2OneSpecification(base.specification) };
}

/** `relatedFields` of the many2many resource field: mail's fields plus type and color. */
export function computeResourceRelatedFields(
  base: readonly RelatedFieldInfo[],
): RelatedFieldInfo[] {
  return [
    ...base,
    { name: 'resource_type', type: 'selection', selection: RESOURCE_TYPE_SELECTION },
    { name: 'color', type: 'integer' },
  ];
}

/** `fieldDependencies` of both many2one resource fields. */
export const RESOURCE_FIELD_DEPENDENCIES: readonly FieldDependency[] = [
  { name: 'display_name', type: 'char' },
  { name: 'resource_type', type: 'selection' },
];

/** `additionalClasses` of both many2one resource fields. */
export const RESOURCE_ADDITIONAL_CLASSES = ['o_field_many2one_avatar'] as const;

/** Placeholder of the card many2many resource field. */
export const SEARCH_RESOURCES_PLACEHOLDER = 'Search resources...';

/** Field widgets registered on "many2many_avatar_resource" variants. */
export const MANY2MANY_AVATAR_RESOURCE_WIDGETS = [
  'many2many_avatar_resource',
  'list.many2many_avatar_resource',
  'card.many2many_avatar_resource',
  'activity.many2many_avatar_resource',
] as const;

export type Many2ManyAvatarResourceWidget = (typeof MANY2MANY_AVATAR_RESOURCE_WIDGETS)[number];

/** Field widgets registered on "many2one_avatar_resource" variants. */
export const MANY2ONE_AVATAR_RESOURCE_WIDGETS = [
  'many2one_avatar_resource',
  'card.many2one_avatar_resource',
] as const;

export type Many2OneAvatarResourceWidget = (typeof MANY2ONE_AVATAR_RESOURCE_WIDGETS)[number];

export interface DisplayAvatarCardValues {
  readonly isSmall: boolean;
  readonly relation: string;
  readonly resourceType?: ResourceType | false;
}

/** `displayAvatarCard(record)`: only a human resource on a large screen opens the card. */
export function computeDisplayAvatarCard(values: DisplayAvatarCardValues): boolean {
  return !values.isSmall && values.relation === RESOURCE_MODEL && values.resourceType === 'user';
}

export interface AvatarImageUrlValues {
  readonly relation: string;
  readonly resId: number;
  readonly resourceType?: ResourceType | false;
}

/** Avatar URL of a human resource tag; a material resource has none. */
export function computeAvatarImageUrl(values: AvatarImageUrlValues): string | undefined {
  return values.resourceType === 'user'
    ? `/web/image/${values.relation}/${values.resId}/avatar_128`
    : undefined;
}

export interface ResourceTagData {
  readonly color?: number;
  readonly resource_type?: ResourceType | false;
}

export interface ResourceTagProps {
  readonly color: number | undefined;
  readonly type: ResourceType | false | undefined;
  readonly imageUrl: string | undefined;
}

/** `getTagProps(record)`: mail's tag props plus the resource color, type and avatar. */
export function computeTagProps<TBase extends object>(values: {
  readonly base: TBase;
  readonly relation: string;
  readonly resId: number;
  readonly data: ResourceTagData;
}): TBase & ResourceTagProps {
  return {
    ...values.base,
    color: values.data.color,
    type: values.data.resource_type,
    imageUrl: computeAvatarImageUrl({
      relation: values.relation,
      resId: values.resId,
      resourceType: values.data.resource_type,
    }),
  };
}

export interface CanOpenValues {
  /** The widget's `options` object; `no_open` presence, not truthiness, decides. */
  readonly options?: { readonly no_open?: boolean };
  readonly viewType: string;
}

/** `extractProps.canOpen`: `no_open` wins when set, else form views can open. */
export function computeCanOpen(values: CanOpenValues): boolean {
  const options = values.options ?? {};
  return 'no_open' in options ? !options.no_open : values.viewType === 'form';
}
