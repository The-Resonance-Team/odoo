/**
 * `res.company._localization_use_documents` (res_company.py:8-11): the base
 * hook always answers false and a localization overrides it to true. The
 * override is the caller's predicate; this port exposes only the base answer
 * every localization starts from.
 */
export function localizationUseDocuments(): false {
  return false;
}
