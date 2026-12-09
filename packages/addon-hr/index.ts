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

// hr.employee behavior (employee core slice). The version company helpers
// collide with the hr.version ones above; the employee variants are aliased.
export type { EmployeeDisplayNameValues } from './lib/employee-display-name';
export { computeEmployeeDisplayName } from './lib/employee-display-name';

export type {
  ChildCountValues,
  CoachValues,
  IsSubordinateValues,
  SubordinatesInput,
  SubordinatesResult,
} from './lib/employee-manager';
export {
  computeChildCount,
  computeCoach,
  computeIsSubordinate,
  computeSubordinates,
  getSubordinates,
} from './lib/employee-manager';

export type {
  AddressValues,
  CompanyChangeWarning,
  CountryStateValues,
  VersionCompanyValues as EmployeeVersionCompanyValues,
  WorkLocationValues,
} from './lib/employee-company-address';
export {
  checkCompanyChange,
  computeAllowedCountryStateIds,
  computeVersionAddressId,
  computeVersionCompanyId as computeEmployeeVersionCompanyId,
  computeWorkLocationId,
} from './lib/employee-company-address';

export type {
  WorkContactCreationValues,
  WorkContactDetails,
  WorkContactDetailsValues,
  WorkContactWrite,
  WorkContactWriteValues,
} from './lib/employee-work-contact';
export {
  checkWorkContactCreation,
  computeWorkContactCreationValues,
  computeWorkContactDetails,
  computeWorkContactWrite,
} from './lib/employee-work-contact';

export type {
  CustomJobTitleValues,
  InverseJobTitleValues,
  JobTitleValues,
  MemberOfDepartmentValues,
} from './lib/employee-job-department';
export {
  computeIsCustomJobTitle,
  computeJobTitle,
  computeMemberOfDepartment,
  inverseJobTitle,
} from './lib/employee-job-department';

export type { SalaryDistributionEntry } from './lib/employee-constraints';
export { checkSalaryDistribution, validateBarcode, validatePin } from './lib/employee-constraints';
