// Public entry point: pure ports of Odoo 20 website_project behavior (the
// project.task partner fields and the WebsiteForm insert_record/extract_data
// overrides). Implementation lives in lib/ and is private
// (packages/README.md). The HTTP controller, the ORM writes, the mail log, the
// views, the data and the frontend JS are not ported; docs/diff/website-project.md
// maps every method to ported, gap or out of scope.

export type { MarkupPart, MarkupValue } from './lib/markup';
export { concatMarkup, escapeHtml, nl2br, nl2brEnclose, nl2brMarkup } from './lib/markup';

export type { TaskPartnerFieldValues, TaskPartnerSource } from './lib/task-partner-fields';
export { computeTaskPartnerFields } from './lib/task-partner-fields';

export type { ExtractedFormData, PartnerRef, TaskFormExtractInput } from './lib/task-form-extract';
export { extractTaskFormData } from './lib/task-form-extract';

export type {
  DefaultFieldRef,
  TaskCustomContentInput,
  TaskCustomContentWritePlan,
  TaskInsertValuesInput,
} from './lib/task-form-insert';
export {
  applyTaskInsertDefaults,
  buildTaskCustomContent,
  EMAIL_FIELD_LABEL,
  METADATA_LABEL,
  OTHER_INFORMATION_LABEL,
  planTaskCustomContentWrite,
} from './lib/task-form-insert';
