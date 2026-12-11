// Public entry point: pure ports of Odoo 20 hr.recruitment.stage,
// hr.applicant.refuse.reason, hr.applicant.category, hr.recruitment.degree
// and hr.recruitment.source field behavior. Implementation lives in lib/ and
// is private (packages/README.md). Views, mail aliases, UTM relations and
// ORM/DML are not ported; docs/diff/hr-recruitment-master.md maps every
// method to ported, gap or out of scope.

export type {
  StageDefaultContext,
  StageSequence,
  StageWarningValues,
} from './lib/hr-recruitment-stage';
export {
  compareStageSequence,
  computeIsWarningVisible,
  getStageDefaultContext,
  STAGE_DEFAULT_ROTTING_THRESHOLD_DAYS,
  STAGE_DEFAULT_SEQUENCE,
} from './lib/hr-recruitment-stage';

export type {
  RefuseReasonTemplateLink,
  TemplateModelDomain,
} from './lib/hr-applicant-refuse-reason';
export {
  getRefuseReasonTemplateDomain,
  REFUSE_REASON_DEFAULT_ACTIVE,
  REFUSE_REASON_DEFAULT_SEQUENCE,
  resolveRefuseReasonTemplate,
} from './lib/hr-applicant-refuse-reason';

export {
  CATEGORY_COLOR_MAX,
  CATEGORY_COLOR_MIN,
  CATEGORY_NAME_UNIQUE_MESSAGE,
  checkCategoryNameUnique,
  computeCategoryDefaultColor,
} from './lib/hr-applicant-category';

export {
  checkDegreeNameUnique,
  checkDegreeScore,
  DEGREE_DEFAULT_SCORE,
  DEGREE_DEFAULT_SEQUENCE,
  DEGREE_NAME_UNIQUE_MESSAGE,
  DEGREE_SCORE_RANGE_MESSAGE,
} from './lib/hr-recruitment-degree';

export type {
  AliasDomainValues,
  SourceAliasDefaults,
  SourceAliasDefaultsValues,
  SourceAliasNameValues,
  SourceHasDomainValues,
} from './lib/hr-recruitment-source';
export {
  computeAliasDomainId,
  computeHasDomain,
  computeSourceAliasName,
  getSourceAliasDefaults,
} from './lib/hr-recruitment-source';
