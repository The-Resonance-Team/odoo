// Public entry point: pure ports of Odoo 20 project_mail_plugin. Implementation
// lives in lib/ and is private (packages/README.md). The HTTP routes, ORM
// searches and writes, access rules, partner creation, avatar image,
// translations and static assets are not ported; docs/diff/project_mail_plugin.md
// maps every method to ported, out of scope or unknown.

export type { Domain, DomainLeaf } from './lib/domain';
export { andDomains, orDomains } from './lib/domain';

export type { SearchRecordsHandler } from './lib/search-records';
export { selectSearchRecordsHandler, shouldSearchAllProjects } from './lib/search-records';

export type {
  FormattedProject,
  ProjectSearchCandidate,
  ProjectSearchOptions,
  ProjectSearchResult,
} from './lib/project-search';
export {
  buildProjectSearchDomain,
  buildProjectSearchResult,
  compareProjectsForSearch,
  formatProjectSearchRecord,
  orderProjectsForSearch,
} from './lib/project-search';

export type {
  FormattedTask,
  SearchableTask,
  TaskFormatValues,
  TaskSearchResult,
} from './lib/task-search';
export {
  buildTaskNameSearchDomain,
  buildTaskSearchResult,
  compareTasksByStateDesc,
  formatTask,
} from './lib/task-search';

export type { ContactDataExtension, ContactDataInput } from './lib/contact-data';
export { buildContactTaskDomain, computeContactDataExtension } from './lib/contact-data';

export type { MailModelAccess } from './lib/access-whitelists';
export {
  extendMailModelsWhitelist,
  extendTranslationModulesWhitelist,
} from './lib/access-whitelists';

export type {
  AttachmentInput,
  AttachmentValues,
  LinkCommand,
  TaskCreateAccessInput,
  TaskCreateError,
  TaskCreateResult,
  TaskCreateValues,
  TaskCreateValuesInput,
} from './lib/task-create';
export {
  buildAttachmentValues,
  buildTaskCreateResult,
  buildTaskCreateValues,
  checkTaskCreateAccess,
  computeTaskCreateSubject,
} from './lib/task-create';

export type { ProjectCreateResult } from './lib/project-create';
export { formatProjectCreateResult } from './lib/project-create';
