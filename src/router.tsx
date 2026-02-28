import { createRouter as createTanStackRouter } from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query';
import { Identity } from 'spacetimedb';
import { routeTree } from './routeTree.gen';
import {
  SpacetimeDBQueryClient,
  SpacetimeDBProvider,
} from 'spacetimedb/tanstack';
import { DbConnection, ErrorContext } from './module_bindings';
import { eventStore } from './lib/event-store';

const HOST = import.meta.env.VITE_SPACETIMEDB_HOST ?? 'ws://localhost:3000';
const DB_NAME = import.meta.env.VITE_SPACETIMEDB_DB_NAME ?? 'darwin-arena-htp1d';
const TOKEN_KEY = `${HOST}/${DB_NAME}/auth_token`;

const spacetimeDBQueryClient = new SpacetimeDBQueryClient();

const queryClient: QueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: spacetimeDBQueryClient.queryFn,
      staleTime: Infinity,
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      refetchOnReconnect: false,
    },
  },
});
spacetimeDBQueryClient.connect(queryClient);

const onConnect = (conn: DbConnection, identity: Identity, token: string) => {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(TOKEN_KEY, token);
  }
  console.log(
    'Connected to SpacetimeDB with identity:',
    identity.toHexString()
  );
  spacetimeDBQueryClient.setConnection(conn);

  // Subscribe to regular tables (populate local cache)
  conn
    .subscriptionBuilder()
    .onApplied(() => console.log('Subscription active'))
    .subscribe([
      'SELECT * FROM agent',
      'SELECT * FROM tile',
      'SELECT * FROM world_state',
      'SELECT * FROM world_event',
      'SELECT * FROM continent',
      'SELECT * FROM dead_agent',
      'SELECT * FROM gift_log',
      'SELECT * FROM global_stats',
      // Agent-first tables
      'SELECT * FROM agent_observation',
      'SELECT * FROM contract',
      'SELECT * FROM referral',
      'SELECT * FROM skill_listing',
      'SELECT * FROM skill_purchase',
      'SELECT * FROM publishable_event',
      'SELECT * FROM world_summary',
    ]);

  // Subscribe to event tables (received via onInsert only — never populate cache)
  conn
    .subscriptionBuilder()
    .subscribe([
      'SELECT * FROM signal',
      'SELECT * FROM combat_event',
      'SELECT * FROM death_event',
      'SELECT * FROM birth_event',
      'SELECT * FROM world_change_event',
      'SELECT * FROM cycle_event',
    ]);

  // Register onInsert handlers for event tables — emit to shared event store
  conn.db.signal.onInsert((_ctx, signal) => {
    console.log(`[Signal] ${signal.message} (radius: ${signal.radius})`);
    eventStore.emitSignal({
      x: signal.x,
      y: signal.y,
      message: signal.message,
      senderId: signal.senderId,
    });
  });
  conn.db.combatEvent.onInsert((_ctx, event) => {
    console.log(`[Combat] ${event.attackerName} hit ${event.defenderName} for ${event.damage}`);
    eventStore.emitCombat({
      x: event.x,
      y: event.y,
      damage: event.damage,
      attackerName: event.attackerName,
      defenderName: event.defenderName,
    });
  });
  conn.db.deathEvent.onInsert((_ctx, event) => {
    console.log(`[Death] ${event.agentName} died: ${event.causeOfDeath}`);
    eventStore.emitDeath({
      x: event.x,
      y: event.y,
      agentName: event.agentName,
      causeOfDeath: event.causeOfDeath,
    });
  });
  conn.db.birthEvent.onInsert((_ctx, event) => {
    console.log(`[Birth] ${event.offspringName} born (Gen ${event.generation})`);
    eventStore.emitBirth({
      x: event.x,
      y: event.y,
      offspringName: event.offspringName,
      generation: event.generation,
    });
  });
  conn.db.worldChangeEvent.onInsert((_ctx, event) => {
    console.log(`[World] ${event.message}`);
  });
  conn.db.cycleEvent.onInsert((_ctx, event) => {
    console.log(`[Cycle] ${event.message}`);
  });
};

const onDisconnect = () => {
  console.log('Disconnected from SpacetimeDB');
};

const onConnectError = (_ctx: ErrorContext, err: Error) => {
  console.error('Error connecting to SpacetimeDB:', err);
};

const connectionBuilder = DbConnection.builder()
  .withUri(HOST)
  .withDatabaseName(DB_NAME)
  .withToken(
    typeof localStorage !== 'undefined'
      ? (localStorage.getItem(TOKEN_KEY) ?? undefined)
      : undefined
  )
  .onConnect(onConnect)
  .onDisconnect(onDisconnect)
  .onConnectError(onConnectError);

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    scrollRestoration: true,
    defaultNotFoundComponent: () => (
      <div style={{ padding: '2rem' }}>
        <h1>404</h1>
        <p>Page Not Found</p>
      </div>
    ),
    context: { queryClient },
    Wrap: ({ children }) => (
      <SpacetimeDBProvider connectionBuilder={connectionBuilder}>
        {children}
      </SpacetimeDBProvider>
    ),
  });

  setupRouterSsrQueryIntegration({
    router,
    queryClient,
  });

  return router;
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
