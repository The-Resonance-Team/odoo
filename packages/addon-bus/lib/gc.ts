// The bus message garbage-collection window.
// Source: odoo-old/addons/bus/models/bus.py (pinned 67611077d3ee):
// - DEFAULT_GC_RETENTION_SECONDS :15
// - _gc_messages :80-89

/** 24 hours, the default of bus.gc_retention_seconds (bus.py:15). */
export const DEFAULT_GC_RETENTION_SECONDS = 60 * 60 * 24;

/**
 * _gc_messages (bus.py:80-89): the DELETE cutoff is now minus the retention
 * in seconds; rows whose create_date is strictly before it are deleted. Odoo
 * reads the retention from ir.config_parameter (bus.gc_retention_seconds,
 * default DEFAULT_GC_RETENTION_SECONDS); the caller resolves it.
 */
export function computeGcCutoff(now: Date, retentionSeconds: number): Date {
  return new Date(now.getTime() - retentionSeconds * 1000);
}
