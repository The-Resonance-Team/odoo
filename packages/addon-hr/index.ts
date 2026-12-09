// Public entry point: pure ports of Odoo 20 hr.department and hr.job master
// data. Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, mail, UI and DML are not ported; docs/diff/hr-master.md maps
// every method to ported, gap or out of scope.

export { isCompanyConsistent } from './lib/company-check';

export type {
  DepartmentCompanyCheckValues,
  DepartmentCompanyValues,
  DepartmentCompleteNameValues,
  DepartmentDisplayNameOptions,
  DepartmentDisplayNameValues,
  DepartmentEmployee,
  DepartmentHierarchy,
  DepartmentHierarchyInput,
  DepartmentHierarchyNode,
  DepartmentRef,
} from './lib/hr-department';
export {
  checkDepartmentCompany,
  checkDepartmentParent,
  computeDepartmentCompanyId,
  computeDepartmentCompleteName,
  computeDepartmentDisplayName,
  computeMasterDepartmentId,
  computeTotalEmployee,
  getChildrenDepartmentIds,
  getDepartmentHierarchy,
} from './lib/hr-department';

export type {
  JobCompanyValues,
  JobEmployeeValues,
  JobEmployees,
  JobNameValues,
  RecruiterCandidate,
} from './lib/hr-job';
export {
  checkJobCompany,
  checkJobNameUnique,
  checkJobRecruitmentCount,
  computeJobEmployees,
  isRecruiterEligible,
} from './lib/hr-job';

// hr.version behavior (version core slice).
export type { CalendarDate } from './lib/calendar-date';

export type {
  CheckedVersionContractPeriod,
  ContractDateValues,
  InContractInput,
  OverlappingPeriodInput,
  VersionContractPeriod,
  VersionDates,
  VersionDatesCheckInput,
  VersionDatesInput,
  VersionPeriodState,
  VersionPeriodStateInput,
} from './lib/version-dates';
export {
  checkContractFinished,
  checkVersionDates,
  computeVersionDates,
  computeVersionPeriodState,
  isInContract,
  isOverlappingPeriod,
} from './lib/version-dates';

export type {
  ContractWageField,
  ContractWageVersion,
  NormalizedWageInput,
} from './lib/version-wage';
export {
  getContractWage,
  getContractWageField,
  getNormalizedWage,
  getSalaryCostsFactor,
} from './lib/version-wage';

export type { VersionCompanyValues } from './lib/version-company';
export { computeVersionCompanyId } from './lib/version-company';
