# ADR 0003: Scripts and tests are TypeScript run directly by Node

- **Status:** Accepted
- **Date:** 2026-11-29

## Context

The storyboard schema (zod, in `renderer/src/storyboard.ts`) is used by both the Remotion renderer and the Node scripts (`validate`, `tts`, `captions`). A second copy in plain JS would drift. A build step or `tsx` adds tooling and a dependency.

Modern Node can run TypeScript directly by stripping the types. This is on by default from Node 22.18 and 23.6. Measured locally, 2026-11-29, on Node 24.22:
- `node scripts/validate.ts` imported `../renderer/src/storyboard.ts` and ran with no flags and no warnings.
- `node --test` found and ran `test/*.test.ts` automatically.

## Decision

- **Scripts and tests are `.ts` files run with plain `node`.** For example: `node scripts/validate.ts`, and `node --test`.
- **They import the schema directly** with explicit extensions, e.g. `import { Storyboard } from "../renderer/src/storyboard.ts"`.
- **`engines.node` is `>=22.18`.**
- **Only TypeScript syntax that Node can strip is allowed:** no `enum`, no `namespace`, no parameter properties, and type-only imports marked `import type`. Turn on `erasableSyntaxOnly` and `allowImportingTsExtensions` (with `noEmit`) in `tsconfig.json` so TypeScript enforces this.
- **Type checking is a separate step** (`npx tsc --noEmit`). Node strips types; it does not check them.

## Consequences

- One schema, zero build steps, and no extra dependencies for scripts or tests.
- Node 20 is not supported. Node 20 reached end of life on 2026-04-30, so that's acceptable.
- **To check in T1:** Remotion's bundler must resolve the `.ts`-extension imports inside `renderer/`. If it doesn't, keep extensionless imports in `renderer/` only and use extensions only in `scripts/` and `test/`. Either way, the schema file needs no imports of its own beyond `zod`.
