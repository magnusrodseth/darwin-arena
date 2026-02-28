# SpacetimeDB Debugging Guide

## Systematic Debugging Checklist

1. **Is SpacetimeDB server reachable?**
   - Local: `spacetime start` running?
   - Maincloud: check `VITE_SPACETIMEDB_HOST` in `.env.local`

2. **Is the module published?**
   ```bash
   spacetime logs darwin-arena-htp1d
   ```
   If "database not found" → publish first.

3. **Are client bindings up to date?**
   ```bash
   pnpm spacetime:generate
   ```
   Always regenerate after any schema change.

4. **Is the reducer being called?**
   Add `console.log()` in the reducer → check `spacetime logs`.
   Client-side: verify `useReducer` + object syntax `{ param: value }`.

5. **Is the subscription receiving data?**
   Check `useSpacetimeDBQuery(tables.myTable)` returns data.
   Ensure table is `public: true` in schema.

## Common Error Patterns

| Symptom | Cause | Fix |
|---------|-------|-----|
| "reading 'tag'" at publish | Indexes in COLUMNS arg | Move indexes to OPTIONS (1st arg) |
| "name is used for multiple entities" | Duplicate index names | Prefix with table name: `task_owner_id` |
| Reducer silently fails | Wrong arg syntax | Use object: `{ name: 'val' }` not `'val'` |
| Data not appearing in client | Table is private | Add `public: true` to table options |
| "Property 'id' is missing" | Missing auto-inc placeholder | Include `id: 0n` in insert |
| BigInt serialization error | `JSON.stringify` with BigInt | Convert first: `id.toString()` |
| Client reconnects every render | `connectionBuilder` not memoized | Already handled in `router.tsx` |
| "Cannot access before initialization" | Circular import | Import `spacetimedb` from `schema.ts` only |
| Index lookup returns undefined | Wrong index name in code | Use exact name from schema (no camelCase transform) |

## Reading Server Logs

```bash
# Last 50 lines
spacetime logs darwin-arena-htp1d --num-lines 50

# Follow in real-time
spacetime logs --follow darwin-arena-htp1d
```

Reducer errors appear as stack traces. Look for `SenderError` (intentional) vs unexpected panics.

## SQL Inspection

Query the database directly to inspect state:

```bash
# As owner (bypasses visibility)
spacetime sql darwin-arena-htp1d "SELECT * FROM my_table"

# As anonymous client (respects public/private)
spacetime sql --anonymous darwin-arena-htp1d "SELECT * FROM my_table"
```

## Nuclear Options (confirm with user first)

```bash
# Clear all data and republish
spacetime publish darwin-arena-htp1d --clear-database -y --module-path spacetimedb

# Delete database entirely
spacetime delete darwin-arena-htp1d
```
