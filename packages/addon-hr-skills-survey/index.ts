// Public entry point: pure ports of the Odoo 20 hr_skills_survey certification
// behavior. Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, storage, data, views and DML are not ported;
// docs/diff/hr_skills_survey.md maps every method to ported, gap or out of
// scope.

export type { ExpirationStatus } from './lib/expiration';
export {
  computeExpirationStatus,
  EXPIRATION_STATUS_SELECTION,
  EXPIRATION_WARNING_MONTHS,
} from './lib/expiration';

export {
  CERTIFICATION_VALIDITY_MONTHS_DEFAULT,
  computeCertificationDateEnd,
} from './lib/certification';

export type {
  CertificationEmployee,
  CertificationResumeLineInput,
  CertificationResumeLinePlan,
  CertificationResumeLineUpdate,
  CertificationResumeLineValues,
  CertificationSurvey,
  CertificationUserInput,
  ExistingCertificationLine,
} from './lib/certification-resume-lines';
export {
  CERTIFICATION_RESUME_LINE_TYPE_XMLID,
  planCertificationResumeLines,
} from './lib/certification-resume-lines';
