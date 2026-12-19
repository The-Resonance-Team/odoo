// Pure ports of the small helpers of Odoo 20 base_automation
// (base_automation.py, pinned 67611077d3ee):
//   DOMAIN_FIELDS_RE            :23-31
//   job_log_level               :34-38
//   _unregister_hook NAMES      :1057-1065

export type JobLogLevel = 'error' | 'warning' | 'info' | 'debug';

/**
 * job_log_level (:34-38): a non-done status logs at ERROR; a done one logs at
 * WARNING above one second, INFO above a tenth, DEBUG otherwise.
 */
export function jobLogLevel(status: string, duration: number): JobLogLevel {
  if (status !== 'done') {
    return 'error';
  }
  if (duration > 1) {
    return 'warning';
  }
  if (duration > 0.1) {
    return 'info';
  }
  return 'debug';
}

/**
 * DOMAIN_FIELDS_RE (:23-31): a field name inside a domain triplet, matched
 * after an opening bracket or parenthesis, with the same quote before and
 * after and two commas following (so the name is the first element of a
 * triplet). The optional relation traversal is skipped, so only the leading
 * field name is captured. Python's \w is Unicode-aware and JavaScript's is
 * not; Odoo field names are ASCII, so the match is the same for real domains.
 */
const DOMAIN_FIELDS_RE =
  /[([]\s*(?<quote>['"])(?<field>[a-z]\w*)(?:\.[.\w]*)?\k<quote>(?:[^,]*?,){2}[^,]*?[()[\]]/g;

/** Every field name the domain string mentions as the head of a triplet. */
export function extractDomainFieldNames(domain: string): string[] {
  const names: string[] = [];
  for (const match of domain.matchAll(DOMAIN_FIELDS_RE)) {
    const field = match.groups?.field;
    if (field) {
      names.push(field);
    }
  }
  return names;
}

/** The methods _unregister_hook removes from every model (:1057-1065). */
export const PATCHED_METHOD_NAMES: readonly string[] = [
  'create',
  'write',
  '_compute_field_value',
  'unlink',
  '_onchange_methods',
  'message_post',
];
