---
name: spacetimedb
description: >
  SpacetimeDB development workflows for the Darwin Arena project.
  Automates common operations: publishing modules, generating bindings, adding
  tables/reducers, and debugging. Guides full-stack feature implementation
  spanning backend schema/reducers and frontend TanStack React integration.
  Use when: (1) adding a new table or reducer to the SpacetimeDB module,
  (2) implementing a feature end-to-end (backend + frontend),
  (3) publishing or generating bindings, (4) debugging SpacetimeDB issues,
  (5) any task involving spacetimedb/ or module_bindings/ directories,
  (6) user says "add a table", "add a reducer", "publish", "generate bindings",
  "spacetimedb", or references the game's backend logic.
---

# SpacetimeDB Development Skill

## Project Layout

```
spacetimedb/src/index.ts   -> Schema (tables) + reducers + lifecycle hooks
src/module_bindings/       -> Generated client bindings (DO NOT EDIT)
src/router.tsx             -> SpacetimeDB connection via spacetimedb/tanstack
src/routes/                -> React pages consuming SpacetimeDB data
spacetime.json             -> Database config (name, server, module-path)
.env.local                 -> VITE_SPACETIMEDB_HOST, VITE_SPACETIMEDB_DB_NAME
```

## Key Commands

```bash
# Publish to maincloud (default)
pnpm spacetime:publish

# Publish to local dev server
pnpm spacetime:publish:local

# Regenerate client bindings after schema changes
pnpm spacetime:generate

# Clear database and republish (destructive — ask user first!)
spacetime publish darwin-arena-htp1d --clear-database -y --module-path spacetimedb

# View server logs
spacetime logs darwin-arena-htp1d

# Follow logs in real-time
spacetime logs --follow darwin-arena-htp1d
```

## Feature Implementation Workflow

When implementing a feature that spans backend and frontend, follow this exact sequence:

### 1. Define table(s) in `spacetimedb/src/index.ts`

Add tables inside the `schema({...})` call. Remember:
- Indexes go in OPTIONS (1st arg), not COLUMNS (2nd arg)
- Use `t.u64().primaryKey().autoInc()` for IDs
- Use BigInt literals: `0n`, `1n`
- Prefix index names with table name to avoid collisions

### 2. Define reducer(s) in `spacetimedb/src/index.ts`

Export reducers below the schema. Remember:
- Name comes from the `export const` — not a string arg
- Use object destructuring for params: `(ctx, { param }) => {}`
- Updates must spread existing row: `ctx.db.table.pk.update({ ...existing, field: newVal })`
- Insert auto-inc fields with `0n` placeholder

### 3. Publish the module

```bash
pnpm spacetime:publish
```

### 4. Regenerate client bindings

```bash
pnpm spacetime:generate
```

### 5. Wire up the frontend

This project uses `spacetimedb/tanstack` (NOT `spacetimedb/react`). Key patterns:

```typescript
// Imports — use tanstack subpath
import { useSpacetimeDB, useReducer, useSpacetimeDBQuery } from 'spacetimedb/tanstack';
import { tables, reducers } from '../module_bindings';

// Read data — useSpacetimeDBQuery (NOT useTable)
const [rows] = useSpacetimeDBQuery(tables.myTable);

// Call reducers — useReducer hook
const myReducer = useReducer(reducers.myReducer);
myReducer({ param: value });

// Connection state
const conn = useSpacetimeDB();
const { isActive } = conn;
```

### 6. Verify end-to-end

- Check server logs: `spacetime logs darwin-arena-htp1d`
- Confirm data appears in the frontend
- Test error cases (missing fields, invalid data)

## TanStack Integration Details

The connection is managed in `src/router.tsx`:
- `SpacetimeDBProvider` wraps the app via TanStack Router's `Wrap`
- `SpacetimeDBQueryClient` bridges SpacetimeDB with TanStack Query
- Auth token persisted in localStorage
- Host/DB name from env vars: `VITE_SPACETIMEDB_HOST`, `VITE_SPACETIMEDB_DB_NAME`

Subscriptions happen automatically via `useSpacetimeDBQuery`. No manual `subscriptionBuilder()` call needed when using TanStack integration.

## Debugging Guide

For systematic SpacetimeDB debugging, see [references/debugging.md](references/debugging.md).

## Schema Patterns

For table design patterns, index strategies, and view examples, see [references/schema-patterns.md](references/schema-patterns.md).
