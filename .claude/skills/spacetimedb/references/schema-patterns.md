# SpacetimeDB Schema Patterns

## Table of Contents

- [Basic Table with Auto-Inc ID](#basic-table-with-auto-inc-id)
- [Table with Identity Owner](#table-with-identity-owner)
- [Table with Indexes](#table-with-indexes)
- [Reducer Patterns](#reducer-patterns)
- [View Patterns](#view-patterns)
- [Scheduled Table](#scheduled-table)
- [Full Feature Example](#full-feature-example)

## Basic Table with Auto-Inc ID

```typescript
const myTable = table(
  { name: 'my_table', public: true },
  {
    id: t.u64().primaryKey().autoInc(),
    name: t.string(),
    createdAt: t.timestamp(),
  }
);
```

## Table with Identity Owner

```typescript
const playerData = table(
  {
    name: 'player_data',
    public: true,
    indexes: [{ name: 'player_data_owner_id', algorithm: 'btree', columns: ['ownerId'] }],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    ownerId: t.identity(),
    score: t.u64(),
  }
);
```

## Table with Indexes

```typescript
const message = table(
  {
    name: 'message',
    public: true,
    indexes: [
      { name: 'message_room_id', algorithm: 'btree', columns: ['roomId'] },
      { name: 'message_sender_id', algorithm: 'btree', columns: ['senderId'] },
    ],
  },
  {
    id: t.u64().primaryKey().autoInc(),
    roomId: t.u64(),
    senderId: t.identity(),
    content: t.string(),
    sentAt: t.timestamp(),
  }
);
```

Index access in reducers — names are used verbatim (no camelCase transform):

```typescript
const msgs = [...ctx.db.message.message_room_id.filter(roomId)];
```

## Reducer Patterns

### CRUD reducer set

```typescript
// Create
export const create_item = spacetimedb.reducer(
  { name: t.string() },
  (ctx, { name }) => {
    ctx.db.item.insert({ id: 0n, name, ownerId: ctx.sender, createdAt: ctx.timestamp });
  }
);

// Update (spread existing row!)
export const update_item = spacetimedb.reducer(
  { itemId: t.u64(), name: t.string() },
  (ctx, { itemId, name }) => {
    const existing = ctx.db.item.id.find(itemId);
    if (!existing) throw new SenderError('Item not found');
    if (existing.ownerId.toHexString() !== ctx.sender.toHexString()) {
      throw new SenderError('Not owner');
    }
    ctx.db.item.id.update({ ...existing, name });
  }
);

// Delete
export const delete_item = spacetimedb.reducer(
  { itemId: t.u64() },
  (ctx, { itemId }) => {
    const existing = ctx.db.item.id.find(itemId);
    if (!existing) throw new SenderError('Item not found');
    if (existing.ownerId.toHexString() !== ctx.sender.toHexString()) {
      throw new SenderError('Not owner');
    }
    ctx.db.item.id.delete(itemId);
  }
);
```

## View Patterns

### Per-user view (uses ctx.sender)

```typescript
spacetimedb.view(
  { name: 'my_items', public: true },
  t.array(Item.rowType),
  (ctx) => [...ctx.db.item.item_owner_id.filter(ctx.sender)]
);
```

### Anonymous view (shared, no ctx.sender)

```typescript
spacetimedb.anonymousView(
  { name: 'leaderboard', public: true },
  t.array(Player.rowType),
  (ctx) => ctx.from.player.where(p => p.score.gt(0))
);
```

## Scheduled Table

```typescript
export const ReminderJob = table(
  { name: 'reminder_job', scheduled: () => run_reminder },
  {
    scheduledId: t.u64().primaryKey().autoInc(),
    scheduledAt: t.scheduleAt(),
    targetId: t.u64(),
  }
);

export const run_reminder = spacetimedb.reducer(
  { arg: ReminderJob.rowType },
  (ctx, { arg }) => {
    // arg.targetId available; row auto-deleted after completion
  }
);

// Schedule: 60 seconds from now
import { ScheduleAt } from 'spacetimedb';
ctx.db.reminderJob.insert({
  scheduledId: 0n,
  scheduledAt: ScheduleAt.time(ctx.timestamp.microsSinceUnixEpoch + 60_000_000n),
  targetId: someId,
});
```

## Full Feature Example

Backend + frontend for a "tasks" feature:

### Backend (`spacetimedb/src/index.ts`)

```typescript
import { schema, table, t } from 'spacetimedb/server';
import { SenderError } from 'spacetimedb/server';

const spacetimedb = schema({
  task: table(
    {
      name: 'task',
      public: true,
      indexes: [{ name: 'task_owner_id', algorithm: 'btree', columns: ['ownerId'] }],
    },
    {
      id: t.u64().primaryKey().autoInc(),
      ownerId: t.identity(),
      title: t.string(),
      done: t.bool(),
      createdAt: t.timestamp(),
    }
  ),
});
export default spacetimedb;

export const create_task = spacetimedb.reducer(
  { title: t.string() },
  (ctx, { title }) => {
    ctx.db.task.insert({ id: 0n, ownerId: ctx.sender, title, done: false, createdAt: ctx.timestamp });
  }
);

export const toggle_task = spacetimedb.reducer(
  { taskId: t.u64() },
  (ctx, { taskId }) => {
    const task = ctx.db.task.id.find(taskId);
    if (!task) throw new SenderError('Task not found');
    ctx.db.task.id.update({ ...task, done: !task.done });
  }
);
```

### Frontend (`src/routes/tasks.tsx`)

```typescript
import { useSpacetimeDB, useReducer, useSpacetimeDBQuery } from 'spacetimedb/tanstack';
import { tables, reducers } from '../module_bindings';

function Tasks() {
  const { isActive } = useSpacetimeDB();
  const [tasks] = useSpacetimeDBQuery(tables.task);
  const createTask = useReducer(reducers.createTask);
  const toggleTask = useReducer(reducers.toggleTask);

  return (
    <ul>
      {tasks.map(task => (
        <li key={task.id.toString()}>
          <button onClick={() => toggleTask({ taskId: task.id })}>
            {task.done ? 'Done' : 'Todo'}: {task.title}
          </button>
        </li>
      ))}
    </ul>
  );
}
```
