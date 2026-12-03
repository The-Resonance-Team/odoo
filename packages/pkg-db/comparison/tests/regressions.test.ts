import { expect, test } from 'bun:test';
import {
  ComparisonConfigError,
  compareSchemas,
  parseTargets,
  targetsFromEnv,
} from '../../src/comparison';
import {
  baselineUrl,
  makeColumn,
  makeConstraint,
  pair,
  referenceUrl,
  rewriteUrl,
  snap,
} from './synthetic';

test('stable baseline rewrite is usable only through explicit opt-in', () => {
  expect(() => parseTargets({ reference: referenceUrl, rewrite: baselineUrl })).toThrow(/opt-in/);
  const opted = parseTargets(
    { reference: referenceUrl, rewrite: baselineUrl },
    { allowStableBaseline: true },
  );
  expect(opted.rewrite.database).toBe('odoo_rewrite_stable');
  expect(opted.rewrite.baselineOptIn).toBe(true);
});

test('stable baseline cannot be a reference or an unrelated reserved target', () => {
  expect(() =>
    parseTargets({ reference: baselineUrl, rewrite: rewriteUrl }, { allowStableBaseline: true }),
  ).toThrow(/rewrite baseline/);
  expect(() =>
    parseTargets(
      {
        reference: referenceUrl,
        rewrite: 'postgresql://u:p@127.0.0.1:55432/other_db',
      },
      { allowStableBaseline: true },
    ),
  ).toThrow(/reserved/);
  expect(() =>
    parseTargets(
      {
        reference: referenceUrl,
        rewrite: 'postgresql://u:p@localhost:55432/odoo_rewrite_stable',
      },
      { allowStableBaseline: true },
    ),
  ).toThrow(/numeric loopback/);
});

test('DNS hostnames cannot select the baseline in either role', () => {
  const dns = 'postgresql://u:p@localhost.localdomain:55432/odoo_rewrite_stable';
  const options = { allowStableBaseline: true };
  expect(() => parseTargets({ reference: dns, rewrite: baselineUrl }, options)).toThrow(
    /numeric loopback/,
  );
  expect(() => parseTargets({ reference: referenceUrl, rewrite: dns }, options)).toThrow(
    /numeric loopback/,
  );
});

test('allowRemote is rejected rather than ignored', () => {
  expect(() =>
    parseTargets({ reference: referenceUrl, rewrite: rewriteUrl }, { allowRemote: true }),
  ).toThrow(/not supported/);
});

test('same-named unknown relations stay one-sided instead of being paired', () => {
  const snapshot = snap([{ schema: 'public', name: 'same_unknown', kind: 'r' }], [], []);
  const report = compareSchemas({
    reference: snapshot,
    rewrite: snapshot,
    targets: pair,
  });
  const unknown = report.concepts.filter((concept) => concept.status === 'unknown');
  expect(unknown).toHaveLength(2);
  expect(unknown.some((concept) => concept.source && concept.target)).toBe(false);
  expect(unknown.map((concept) => [concept.source, concept.target])).toEqual([
    ['public.same_unknown', null],
    [null, 'public.same_unknown'],
  ]);
  expect(report.objects.unmappedReferenceRelations).toEqual(['public.same_unknown']);
  expect(report.objects.unmappedRewriteRelations).toEqual(['public.same_unknown']);
});

test('credential-less and malformed URLs fail with sanitized errors', () => {
  expect(() =>
    parseTargets({
      reference: 'postgresql://u@127.0.0.1:55617/odoo_ref',
      rewrite: rewriteUrl,
    }),
  ).toThrow(ComparisonConfigError);
  let message = '';
  try {
    parseTargets({
      reference: 'postgresql://u:p@127.0.0.1:55617/%QQ',
      rewrite: rewriteUrl,
    });
  } catch (error) {
    message = error instanceof Error ? error.message : String(error);
  }
  expect(message).toContain('ODOO_REFERENCE_DATABASE_URL');
  expect(message).not.toContain('%QQ');
  expect(message).not.toContain('ref-secret');
});

test('ambient PG variables cannot select targets or credentials', () => {
  const parsed = targetsFromEnv({
    ODOO_REFERENCE_DATABASE_URL: referenceUrl,
    REWRITE_DATABASE_URL: rewriteUrl,
    PGHOST: 'db.example.internal',
    PGDATABASE: 'wrong_database',
    PGUSER: 'ambient_user',
    PGPASSWORD: 'ambient-secret-DO-NOT-PRINT',
  });
  expect(parsed.reference.user).toBe('ref_user');
  expect(parsed.reference.password).toBe('ref-secret');
  expect(parsed.rewrite.host).toBe('127.0.0.1');
  expect(parsed.rewrite.database).toBe('odoo_rw');
});

test('different foreign-key targets are a physical difference despite equal counts', () => {
  const report = compareSchemas({
    reference: snap(
      [
        { schema: 'public', name: 'res_partner', kind: 'r' },
        { schema: 'public', name: 'uom_uom', kind: 'r' },
      ],
      [makeColumn('public', 'res_partner', 'id'), makeColumn('public', 'uom_uom', 'id')],
      [
        makeConstraint(
          'public',
          'res_partner',
          'ref',
          'FOREIGN KEY (id) REFERENCES res_company(id)',
        ),
        makeConstraint('public', 'uom_uom', 'uom_ref', 'FOREIGN KEY (id) REFERENCES uom_uom(id)'),
      ],
    ),
    rewrite: snap(
      [
        { schema: 'public', name: 'Partner', kind: 'r' },
        { schema: 'public', name: 'UnitOfMeasure', kind: 'r' },
      ],
      [makeColumn('public', 'Partner', 'id'), makeColumn('public', 'UnitOfMeasure', 'id')],
      [
        makeConstraint('public', 'Partner', 'other', 'FOREIGN KEY (id) REFERENCES res_users(id)'),
        makeConstraint(
          'public',
          'UnitOfMeasure',
          'other_uom',
          'FOREIGN KEY (id) REFERENCES uom_uom(id)',
        ),
      ],
    ),
    targets: pair,
  });
  const partner = report.concepts.find((concept) => concept.source === 'public.res_partner');
  expect(partner?.physical).toBe('differs');
  expect(partner?.differences.join(' ')).toContain('res_company');
  expect(report.objects.physicalDifferenceCount).toBe(1);
});

test('equal compared properties stay unknown because other properties were not examined', () => {
  const report = compareSchemas({
    reference: snap(
      [{ schema: 'public', name: 'uom_uom', kind: 'r' }],
      [makeColumn('public', 'uom_uom', 'id')],
      [],
    ),
    rewrite: snap(
      [{ schema: 'public', name: 'UnitOfMeasure', kind: 'r' }],
      [makeColumn('public', 'UnitOfMeasure', 'id')],
      [],
    ),
    targets: pair,
  });
  const uom = report.concepts.find((concept) => concept.source === 'public.uom_uom');
  expect(uom?.physical).toBe('unknown');
  expect(report.unexaminedProperties).toContain('indexes');
  expect(report.unexaminedProperties).toContain('defaults');
  expect(report.summary).toContain('unknown');
  expect(report.objects.physicalUnknownCount).toBe(1);
});

test('same-named relations in other schemas stay unknown', () => {
  const report = compareSchemas({
    reference: snap(
      [
        { schema: 'public', name: 'res_partner', kind: 'r' },
        { schema: 'archive', name: 'res_partner', kind: 'r' },
      ],
      [
        makeColumn('public', 'res_partner', 'id'),
        makeColumn('public', 'res_partner', 'name', 'text'),
        makeColumn('archive', 'res_partner', 'id'),
        makeColumn('archive', 'res_partner', 'legacy_only', 'text'),
      ],
      [],
    ),
    rewrite: snap(
      [
        { schema: 'public', name: 'Partner', kind: 'r' },
        { schema: 'archive', name: 'Partner', kind: 'r' },
      ],
      [
        makeColumn('public', 'Partner', 'id'),
        makeColumn('public', 'Partner', 'name', 'text'),
        makeColumn('archive', 'Partner', 'id'),
      ],
      [],
    ),
    targets: pair,
  });
  const mapped = report.concepts.find((concept) => concept.source === 'public.res_partner');
  expect(mapped?.status).toBe('mapped');
  expect(mapped?.differences.join(' ')).not.toContain('legacy_only');
  const archive = report.concepts.filter((concept) => concept.status === 'unknown');
  expect(archive.map((concept) => concept.source ?? concept.target).sort()).toEqual([
    'archive.Partner',
    'archive.res_partner',
  ]);
});

test('generated-ID claim is limited to the evidenced identity column', () => {
  const report = compareSchemas({
    reference: snap(
      [{ schema: 'public', name: 'uom_uom', kind: 'r' }],
      [makeColumn('public', 'uom_uom', 'id'), makeColumn('public', 'uom_uom', 'sequence')],
      [],
    ),
    rewrite: snap(
      [{ schema: 'public', name: 'UnitOfMeasure', kind: 'r' }],
      [
        makeColumn('public', 'UnitOfMeasure', 'id', 'bigint'),
        makeColumn('public', 'UnitOfMeasure', 'sequence', 'bigint'),
      ],
      [],
    ),
    targets: pair,
  });
  const uom = report.concepts.find((concept) => concept.source === 'public.uom_uom');
  const differences = uom?.differences ?? [];
  expect(differences).toContain('column id: integer -> bigint (evidenced generated ID)');
  expect(differences.join(' ')).not.toContain('generated target ID');
  expect(differences.some((item) => item.includes('sequence') && item.includes('unknown'))).toBe(
    true,
  );
});

test('view and table kinds are not treated as equal', () => {
  const report = compareSchemas({
    reference: snap(
      [{ schema: 'public', name: 'res_partner', kind: 'r' }],
      [makeColumn('public', 'res_partner', 'id')],
      [],
    ),
    rewrite: snap(
      [{ schema: 'public', name: 'Partner', kind: 'v' }],
      [makeColumn('public', 'Partner', 'id')],
      [],
    ),
    targets: pair,
  });
  const partner = report.concepts.find((concept) => concept.source === 'public.res_partner');
  expect(partner?.physical).toBe('differs');
  expect(partner?.differences).toContain('kind: r -> v');
});
