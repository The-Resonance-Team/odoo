// Public entry point: pure ports of Odoo 20 resource_mail behavior. Implementation lives
// in lib/ and is private (packages/README.md); docs/diff/resource_mail.md maps every method.

export type {
  ResourceDisplayKind,
  ResourceResourceRecord,
  ResourceType,
} from './lib/resource-type';

export {
  computeResourceDisplayKind,
  isResourceType,
  RESOURCE_MODEL,
  RESOURCE_TYPE_DEFAULT,
  RESOURCE_TYPE_SELECTION,
  RESOURCE_USER_MODEL,
  resourceTypeLabel,
} from './lib/resource-type';

export type {
  AvatarCardDisplayAvatarValues,
  AvatarCardFieldEntry,
  AvatarCardNameValues,
  AvatarCardUserValues,
} from './lib/avatar-card';

export {
  computeAvatarCardDisplayAvatar,
  computeAvatarCardModels,
  computeAvatarCardName,
  computeAvatarCardUser,
  extendAvatarCardFields,
} from './lib/avatar-card';

export type {
  AvatarImageUrlValues,
  CanOpenValues,
  DisplayAvatarCardValues,
  FieldDependency,
  FieldSpecification,
  M2OProps,
  Many2ManyAvatarResourceWidget,
  Many2OneAvatarResourceWidget,
  RelatedFieldInfo,
  ResourceTagData,
  ResourceTagProps,
} from './lib/resource-fields';

export {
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
} from './lib/resource-fields';
