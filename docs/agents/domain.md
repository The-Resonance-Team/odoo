# Domain docs

## Before exploring

1. Read `GLOSSARY-MAP.md` and the glossaries relevant to the task.
2. Read any relevant `CONTEXT.md` or `CONTEXT-MAP.md` when present.
3. Read applicable system-wide decisions in `docs/adr/` and any
   context-specific decisions in that context's `docs/adr/`.

The root `GLOSSARY.md` defines shared business terms.
`packages/pkg-db/GLOSSARY.md` defines database identity terms. Database schema
maps and reference profiles are indexed in `packages/pkg-db/docs/README.md`.

## Use the glossary's vocabulary

Use the defined terms in issues, proposals, hypotheses, and test names. Do not
substitute a synonym listed under `_Avoid_`. When a concept is missing,
reconsider it or record the gap for `/domain-modeling`.

## Flag ADR conflicts

Surface a contradiction with an existing ADR instead of silently overriding it.
