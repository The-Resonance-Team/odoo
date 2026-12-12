// Low-level value parsing for survey.question validation.
// Source: odoo-old/addons/survey/models/survey_question.py (pinned 67611077d3ee)
// Used by validate_question (:456-490) and its _validate_* helpers
// (:492-588). The Odoo helpers come from odoo.tools (email_normalize) and the
// ORM fields (float, int, Date/Datetime.from_string).

export function emailNormalize(text: string): string | null {
  const trimmed = text.trim();
  const angle = /<([^<>]*)>\s*$/.exec(trimmed);
  const candidate = (angle ? angle[1] : trimmed).trim();
  if (/[,;]/.test(candidate)) {
    return null;
  }
  const match = /^([^\s@<>]+)@([^\s@<>]+)$/.exec(candidate);
  if (!match) {
    return null;
  }
  const local = match[1];
  const domain = match[2].toLowerCase();
  if (!domain.includes('.') && !/^[a-z0-9-]+$/i.test(domain)) {
    return null;
  }
  return `${local}@${domain}`;
}

/** Python float() for the values an answer field receives; null on error. */
export function toFloat(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

/** Python int() for ids; null when the value is not an integer. */
export function toInt(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value;
  }
  if (typeof value === 'string' && /^[+-]?\d+$/.test(value.trim())) {
    return Number.parseInt(value, 10);
  }
  return null;
}

/** fields.Date.from_string: `YYYY-MM-DD` as a UTC timestamp; null if invalid. */
export function parseDate(value: string | null): number | null {
  if (!value) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(time) ? null : time;
}

/** fields.Datetime.from_string: `YYYY-MM-DD HH:MM:SS` as UTC; null if invalid. */
export function parseDatetime(value: string | null): number | null {
  if (!value) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value.trim());
  if (!match) {
    return null;
  }
  const time = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6] ?? 0),
  );
  return Number.isNaN(time) ? null : time;
}

export function asAnswerList(answer: unknown): readonly unknown[] {
  if (Array.isArray(answer)) {
    return answer;
  }
  if (answer && typeof answer === 'object') {
    return Object.keys(answer);
  }
  return answer ? [answer] : [];
}
