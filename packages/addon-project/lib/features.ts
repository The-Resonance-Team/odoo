// Pure ports of Odoo 20 project.project feature-group helpers.
// Source: odoo-old/addons/project/models/project_project.py
//   _check_project_group_with_field :908-933
//   _get_project_features_mapping   :935-941
//   check_features_enabled          :943-959
// Writing groups (Command.link/unlink) and `has_group` stay in the caller:
// these functions only decide which side effect or flag applies.

/** `_get_project_features_mapping` (project_project.py:935-941). */
export const PROJECT_FEATURES_MAPPING = {
  allow_task_dependencies: 'project.group_project_task_dependencies',
  allow_milestones: 'project.group_project_milestone',
  allow_recurring_tasks: 'project.group_project_recurring_tasks',
} as const;

export type ProjectFeature = keyof typeof PROJECT_FEATURES_MAPPING;

export type GroupChange = 'add' | 'remove' | null;

/**
 * `_check_project_group_with_field` (project_project.py:908-933): add the
 * feature group to the base user group when the user lacks it but a project
 * enables the field; remove it (and clear its users) when the user has it but
 * no project enables the field. Returns null when nothing changes.
 */
export function computeProjectGroupChange(
  hasUserGroup: boolean,
  hasProjectFieldSet: boolean,
): GroupChange {
  if (!hasUserGroup && hasProjectFieldSet) {
    return 'add';
  }
  if (hasUserGroup && !hasProjectFieldSet) {
    return 'remove';
  }
  return null;
}

export interface FeaturesEnabledValues {
  /** `env.user.has_group('project.group_project_user')`; false returns {} (:944-945). */
  readonly hasProjectUserGroup: boolean;
  /** `has_group` per mapped group. */
  readonly groupFlags: Readonly<Record<string, boolean>>;
  /** `updated_features`; when given, only those keys are returned (:946-951). */
  readonly updatedFeatures?: readonly ProjectFeature[];
}

/**
 * `check_features_enabled` (project_project.py:943-959): the enabled state of
 * every feature, or only of the updated ones. Group membership is an input.
 */
export function computeFeaturesEnabled(
  values: FeaturesEnabledValues,
): Partial<Record<ProjectFeature, boolean>> {
  if (!values.hasProjectUserGroup) {
    return {};
  }
  const features = Object.keys(PROJECT_FEATURES_MAPPING) as ProjectFeature[];
  // An empty list is falsy in Python, so it reports every feature (:952-959).
  const updatedFeatures =
    values.updatedFeatures && values.updatedFeatures.length > 0 ? values.updatedFeatures : null;
  const result: Partial<Record<ProjectFeature, boolean>> = {};
  for (const feature of features) {
    if (updatedFeatures && !updatedFeatures.includes(feature)) {
      continue;
    }
    result[feature] = values.groupFlags[PROJECT_FEATURES_MAPPING[feature]] ?? false;
  }
  return result;
}
