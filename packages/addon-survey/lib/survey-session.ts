// Pure ports of survey.survey session helpers.
// Source: odoo-old/addons/survey/models/survey_survey.py (pinned 67611077d3ee)
//   _compute_session_code          :331-338
//   _compute_session_link          :341-350
//   _get_session_most_voted_answers:934-972
//   _generate_session_codes        :1298-1323
// The ORM (search, flush) and randomness stay in the caller; the port takes
// the existing codes and a random.randint source.

/**
 * `_generate_session_codes` (survey_survey.py:1298-1323): try 4-digit codes
 * first, growing to 10 digits until enough unique codes exist. Each round
 * draws `code_count + 20` candidates. Odoo returns a Python set (unordered);
 * this port returns an array in insertion order, with null for codes it could
 * not generate.
 */
export interface GenerateSessionCodesValues {
  readonly codeCount: number;
  readonly excludedCodes: readonly string[];
  readonly existingCodes: readonly string[];
  /** random.randint(lower, upper), inclusive. */
  readonly randomInt: (lower: number, upper: number) => number;
}

export function generateSessionCodes(values: GenerateSessionCodesValues): (string | null)[] {
  const codes = new Set<string>();
  const unavailable = new Set<string>([...values.excludedCodes, ...values.existingCodes]);
  for (let digits = 4; digits < 10; digits += 1) {
    const lower = 10 ** (digits - 1);
    const upper = lower * 10 - 1;
    const candidates = new Set<string>();
    for (let index = 0; index < values.codeCount + 20; index += 1) {
      candidates.add(String(values.randomInt(lower, upper)));
    }
    for (const candidate of candidates) {
      if (!unavailable.has(candidate)) {
        codes.add(candidate);
      }
    }
    if (codes.size >= values.codeCount) {
      return [...codes].slice(0, values.codeCount);
    }
  }
  return [
    ...codes,
    ...(Array.from({ length: Math.max(0, values.codeCount - codes.size) }, () => null) as null[]),
  ];
}

export interface ComputeSessionCodeValues {
  readonly sessionCode: string | null;
  /** Codes of the other surveys in the recordset. */
  readonly excludedCodes: readonly string[];
  /** Codes already stored in the database. */
  readonly existingCodes: readonly string[];
  readonly randomInt: (lower: number, upper: number) => number;
}

/**
 * `_compute_session_code` (survey_survey.py:331-338): an existing code is
 * kept; an empty one gets a freshly generated unique code.
 */
export function computeSessionCode(values: ComputeSessionCodeValues): string | null {
  if (values.sessionCode) {
    return values.sessionCode;
  }
  return (
    generateSessionCodes({
      codeCount: 1,
      excludedCodes: values.excludedCodes,
      existingCodes: values.existingCodes,
      randomInt: values.randomInt,
    })[0] ?? null
  );
}

interface SplitUrl {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

function splitUrl(url: string): SplitUrl {
  const match =
    /^(?:([a-zA-Z][a-zA-Z0-9+.-]*):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/.exec(url);
  return {
    scheme: match?.[1] ?? '',
    netloc: match?.[2] ?? '',
    path: match?.[3] ?? '',
    query: match?.[4] ?? '',
    fragment: match?.[5] ?? '',
  };
}

/**
 * `e_path.lstrip('/\\\x00-\x20')` from urljoin: slashes, backslashes and
 * control characters up to space are dropped from the start of the extra path.
 */
function stripLeadingPathCharacters(path: string): string {
  let index = 0;
  while (index < path.length) {
    const code = path.charCodeAt(index);
    if (path[index] !== '/' && path[index] !== '\\' && code > 0x20) {
      break;
    }
    index += 1;
  }
  return path.slice(index);
}

/**
 * _is_within_path (urls.py:13-17): the path is the base path itself, a child of
 * it, or the base path already ends with a slash.
 */
function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * urllib.parse.unquote(path, errors='strict'): percent escapes become bytes and
 * decode as UTF-8; a malformed escape is kept literally, invalid UTF-8 throws.
 */
function unquote(path: string): string {
  const bytes: number[] = [];
  const encoder = new TextEncoder();
  for (let index = 0; index < path.length; index += 1) {
    const char = path[index] as string;
    const hex = path.slice(index + 1, index + 3);
    if (char === '%' && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(Number.parseInt(hex, 16));
      index += 2;
    } else {
      bytes.push(...encoder.encode(char));
    }
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
}

/** _contains_dot_segments (urls.py:7-10): dot segments after percent-decoding. */
function hasDotSegments(path: string): boolean {
  return unquote(path)
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

/**
 * Odoo `tools.urls.urljoin` (odoo/tools/urls.py:20-81): append a relative URL
 * to a trusted base, keep the base scheme/host, normalize duplicate slashes
 * and refuse dot segments (after percent-decoding). The absolute-extra branch
 * checks that the extra path is within the base path (_is_within_path).
 */
export function joinUrl(base: string, extra: string): string {
  const baseUrl = splitUrl(base);
  const extraUrl = splitUrl(extra);
  let extraPath = extraUrl.path;
  if (extraUrl.scheme || extraUrl.netloc) {
    if (
      extraUrl.scheme !== baseUrl.scheme ||
      extraUrl.netloc !== baseUrl.netloc ||
      !isWithinPath(extraPath, baseUrl.path)
    ) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraPath = extraPath.slice(baseUrl.path.length);
  }
  let path = baseUrl.path;
  if (extraPath) {
    path = `${path}/${stripLeadingPathCharacters(extraPath)}`;
  }
  path = path.replace(/\/+/g, '/');
  if (hasDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }
  const authority = baseUrl.scheme || baseUrl.netloc ? `${baseUrl.scheme}://${baseUrl.netloc}` : '';
  return `${authority}${path}${extraUrl.query ? `?${extraUrl.query}` : ''}${
    extraUrl.fragment ? `#${extraUrl.fragment}` : ''
  }`;
}

export interface ComputeSessionLinkValues {
  readonly sessionCode: string | null;
  readonly baseUrl: string;
  readonly startUrl: string;
}

/**
 * `_compute_session_link` (survey_survey.py:341-350): the short session URL
 * when a code exists, otherwise the survey start URL.
 */
export function computeSessionLink(values: ComputeSessionLinkValues): string {
  return joinUrl(values.baseUrl, values.sessionCode ? `/s/${values.sessionCode}` : values.startUrl);
}

export interface SessionAnswerLine {
  readonly questionId: number;
  readonly suggestedAnswerId: number | null;
}

export interface MostVotedAnswer {
  readonly questionId: number;
  readonly answerId: number;
}

/**
 * `_get_session_most_voted_answers` (survey_survey.py:934-972), counting
 * part only: per question, the suggested answer with the most votes, ties
 * going to the first answer seen. The fake user_input and its lines are the
 * caller's.
 */
export function prepareMostVotedAnswers(lines: readonly SessionAnswerLine[]): MostVotedAnswer[] {
  const answerable = lines.filter(
    (line): line is SessionAnswerLine & { suggestedAnswerId: number } =>
      line.suggestedAnswerId !== null,
  );
  const votesByAnswer = new Map<number, number>();
  for (const line of answerable) {
    if (!votesByAnswer.has(line.suggestedAnswerId)) {
      votesByAnswer.set(line.suggestedAnswerId, 0);
    }
  }
  for (const line of answerable) {
    votesByAnswer.set(line.suggestedAnswerId, (votesByAnswer.get(line.suggestedAnswerId) ?? 0) + 1);
  }
  const questionIds: number[] = [];
  for (const line of answerable) {
    if (!questionIds.includes(line.questionId)) {
      questionIds.push(line.questionId);
    }
  }
  const answerQuestion = new Map(
    answerable.map((line) => [line.suggestedAnswerId, line.questionId]),
  );
  return questionIds.map((questionId) => {
    let mostVoted: number | null = null;
    for (const answerId of votesByAnswer.keys()) {
      if (answerQuestion.get(answerId) !== questionId) {
        continue;
      }
      if (
        mostVoted === null ||
        (votesByAnswer.get(mostVoted) ?? 0) < (votesByAnswer.get(answerId) ?? 0)
      ) {
        mostVoted = answerId;
      }
    }
    return { questionId, answerId: mostVoted as number };
  });
}
