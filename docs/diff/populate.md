# Populate

## Scope

Odoo 20 `populate` (Hidden/Tools) generates synthetic data for performance
testing. The addon defines blueprint models (XML/JSON definitions), session/job
orchestration, a generator framework (scalar/choice/temporal/textual/binary/
relation/reference/properties/misc/fake), distributions, and a CLI/worker
runtime. Odoo source is the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/populate/`).

The rewrite ports the pure, ORM-free decisions as a deep module in
`packages/addon-populate` (root `index.ts`, private `lib/`). It does not
port database models, ORM execution, multiprocessing workers, the CLI command,
profiling, or PostgreSQL locking. Storage/runtime wiring would belong in
`pkg-db`/apps and is not asserted here.

Out of scope: ORM model definitions (`populate.blueprint/session/job/model.data`),
record creation/write/function execution, DB domains/searches, advisory locks,
VACUUM ANALYZE, multiprocessing/spawn workers, profiler integration, the
`odoo-bin populate` CLI, Faker provider auto-discovery, and Odoo XPath
template inheritance.

Odoo references below are to `addons/populate/` at the pinned ref.

## Method / behavior mapping

### Seed (`utils/seed.py`)

| Odoo 20 behavior | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `derive_seed_from(base_seed, index)` SHA-256, first 4 bytes big-endian, mask `0x7FFFFFFF` | `utils/seed.py:5-21` | `deriveSeedFrom` | **Ported**. Deterministic signed 31-bit seed. Unit tests pin known vectors against the Odoo algorithm (`tests/seed.test.ts`). |

### Distributions (`utils/distributions.py`)

| Odoo 20 behavior | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `clamp` | `utils/distributions.py:20-22` | `clamp` | **Ported**. |
| Distribution parse/from_definition/registry | `utils/distributions.py:62-153` | `parseDistributionDefinition`, `distributionFromDefinition`, `createDistribution` | **Ported** for the string format `name(k=v,...)` and factory creation. Registry is an explicit name switch (no Python subclass registry side effect). |
| `sample_discrete`/`sample_continuous` rejection + clamp fallback, unbiased integer end | `utils/distributions.py:162-227` | `Distribution.sampleDiscrete`/`sampleContinuous` (base) | **Ported**. Uses injected `RandomSource` instead of Python `random.Random`. |
| `choice`/`choices`/`pick` | `utils/distributions.py:229-269` | `choice`/`choices`/`pick` | **Ported**. |
| `WeightedDistribution` (weights validation, baked-in choice/choices, no bounded sampling) | `utils/distributions.py:272-325` | `WeightedDistribution` | **Ported**. |
| `NormalDistribution` (std > 0) | `utils/distributions.py:328-361` | `NormalDistribution` | **Ported**. |
| `UniformDistribution` (bounded/unbounded, direct overlap sampling) | `utils/distributions.py:364-431` | `UniformDistribution` | **Ported**. |
| `ExponentialDistribution` (rate > 0) | `utils/distributions.py:434-465` | `ExponentialDistribution` | **Ported**. |
| `BetaDistribution` (alpha/beta > 0, stretch over bounds) | `utils/distributions.py:468-520` | `BetaDistribution` | **Ported**. |
| `PoissonDistribution` (Knuth, no continuous sampling) | `utils/distributions.py:523-572` | `PoissonDistribution` | **Ported**. |
| `TriangularDistribution` (mode bounds) | `utils/distributions.py:575-612` | `TriangularDistribution` | **Ported**. |

### Generator / planning helpers (`generators/generator.py`, `models/job.py`, `models/session.py`)

| Odoo 20 behavior | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `DEFAULT_GENERATORS`, `DEFAULT_WEIGHT`, `MAX_RETRY` | `generators/generator.py:68-98` | `DEFAULT_GENERATORS`, `DEFAULT_WEIGHT`, `MAX_RETRY` | **Ported**. Values match Odoo mapping. |
| `round_robin_subset` | `generators/generator.py:554-564` | `roundRobinSubset` | **Ported**. |
| `seen_entry` uniqueness normalization | `generators/generator.py:567-580` | `seenEntry`, `seenEntryKey` | **Ported** as deterministic structural keys (JSON key form) covering lists/sets/dicts/scalars used by generators. |
| `Job._create_subjobs` batch sizing / seed index plan | `models/job.py:159-218` | `planSubjobBatches`, `MAX_RECORD_COMMIT_SIZE` | **Ported** for the pure split math (max per worker capped at 1000, sequential seed indexes). Actual subjob ORM creation/IDs are out of scope. |
| `scale` / count floor/min-1 | `models/session.py:262-269` | `scaleBlockCount` | **Ported**. |
| `Job.is_executable` / progress / `Session.progress` | `models/job.py:99-133`, `models/session.py:124-132` | `isExecutableJob`, `jobProgress`, `sessionProgress` | **Ported** as pure calculations given counts/flags. |
| `has_platform_enabled_multiprocessing` env default | `models/session.py:52-55` | `isMultiprocessingEnabledEnv` | **Ported** (truthy default, common str2bool values). |
| CLI duration formatting | `cli/populate.py:236-246` | `formatDuration` | **Ported**. |
| Session lock namespace value | `models/session.py:47` | `POPULATE_SESSION_LOCK_NAMESPACE` | **Ported** as constant; advisory lock acquire/release SQL is out of scope. |

### Blueprint XML (`utils/xml.py`)

| Odoo 20 behavior | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ensure_root` wrapping | `utils/xml.py:16-40` | `ensureRoot` | **Ported** for the structural decision (wrap non-data / multiple roots / empty into `<data>`). |
| `parse` XML -> operation blocks | `utils/xml.py:43-175` | `parseBlueprintXml`, `parseXmlNodes`, `parseXmlRoot` | **Ported** for the blueprint block/target shape and validations covered by tests (operation/model/ref-id rules, count/scale/batched/parallel/context, arg indexing, duplicate target names). Uses a minimal XML node parser (not lxml) so only blueprint-shaped XML is supported. |
| `expand_imports` | `utils/xml.py:194-216` | `expandImports` | **Ported** over structural nodes (direct-child enforcement, fragment child inlining). |
| `namespace_references` | `utils/xml.py:219-236` | `namespaceReferences` | **Ported** (prefix declared create ids and matching ref base / dot paths). |
| `apply_inheritance_specs` / `apply_inheritance` | `utils/xml.py:178-192` | none | **Unported (out of scope)**. Odoo delegates to `template_inheritance.apply_inheritance_specs` (XPath/lxml). No faithful non-lxml XPath inheritance engine is included. |

### Not ported / unknown

| Odoo 20 behavior | Source | Status and evidence |
| --- | --- | --- |
| Blueprint ORM model, constraints, definition resolution/import loading | `models/blueprint.py` | **Unported**. Depends on ORM registry, XML id refs, module loading, and lxml inheritance. Structural parse/namespace/import helpers are ported; full model behavior is not. |
| Session/job ORM lifecycle, execution, retries, commit/rollback | `models/session.py`, `models/job.py` | **Unported**. DB/ORM/transaction/multiprocessing behavior. Pure count/progress/split decisions are ported. |
| `generate_values` dependency ordering and generator runtime | `generators/generator.py`, `generators/*.py` | **Unported**. Coupled to ORM fields/env/recordsets/domains/safe_eval/Faker. Constants/helpers only. |
| `DynamicDomain`, `get_ref_domain`, `get_undefined_names` / safe eval checks | `utils/orm.py`, `utils/expression.py` | **Unported / unknown runtime parity**. Python AST/literal_eval/safe_eval and ORM domain semantics are not reproduced in TS. |
| CLI, worker bootstrap, profiling, loading data files | `cli/populate.py`, `utils/populate_worker.py`, `utils/profiling.py`, `utils/loading.py` | **Unported** (runtime/tooling). |
| Faker fake generator discovery/registration | `generators/__init__.py`, `generators/fake.py` | **Unported**. Depends on Faker and ORM env. |

## Evidence

- Source inspected: `odoo-old/addons/populate/__manifest__.py`, `__init__.py`, `generators/*.py`, `models/*.py`, `utils/*.py`, `cli/populate.py`, `security/ir.access.csv`, `README.rst` (pinned ref `67611077d3ee`).
- No Odoo `addons/populate/tests` directory exists at the pinned ref (inspected).
- Unit tests: `packages/addon-populate/tests/*.test.ts` (bun test) cover seed vectors, distribution decisions, planning helpers, and blueprint XML parsing/namespace/import behavior.
