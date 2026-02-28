import { Elysia, t, error } from 'elysia';
import { cors } from '@elysiajs/cors';
import { openapi } from '@elysiajs/openapi';
import { ConnectionManager } from './db';
import { rateLimit, type RateLimitStore } from './rate-limit';

const PORT = process.env.PORT ?? 3001;
const SPACETIMEDB_URI =
  process.env.SPACETIMEDB_URI ?? 'wss://maincloud.spacetimedb.com';
const SPACETIMEDB_DB = process.env.SPACETIMEDB_DB ?? 'darwin-arena-htp1d';

const db = new ConnectionManager(SPACETIMEDB_URI, SPACETIMEDB_DB);

// ────────────────────────────────────────────────────────────
// Auth middleware — Elysia derive pattern
//
// Usage:
//   .use(requireAuth)           → adds `apiKey` + `agentEntry` to context
//   .use(requireAgentOwnership) → also validates :id param matches the key
// ────────────────────────────────────────────────────────────

/**
 * Derive plugin: extracts and validates Bearer API key.
 * Adds `apiKey` and `agentEntry` to the handler context.
 */
const requireAuth = new Elysia({ name: 'auth' })
  .derive({ as: 'scoped' }, ({ headers }) => {
    const authorization = headers['authorization'];
    if (!authorization?.startsWith('Bearer ')) {
      throw error(401, {
        error: 'Unauthorized',
        message: 'Missing or invalid Authorization header. Use: Authorization: Bearer <apiKey>',
      });
    }

    const apiKey = authorization.slice(7);
    const agentEntry = db.getAgentEntry(apiKey);
    if (!agentEntry) {
      throw error(401, {
        error: 'Unauthorized',
        message: 'Invalid API key. Register at POST /register to get one.',
      });
    }

    return { apiKey, agentEntry };
  });

/**
 * Guard plugin: requireAuth + validates that the :id route param
 * matches the authenticated agent's ID. Prevents agent A from
 * controlling agent B.
 */
const requireAgentOwnership = new Elysia({ name: 'agent-ownership' })
  .use(requireAuth)
  .derive({ as: 'scoped' }, ({ agentEntry, params }: any) => {
    const id = (params as any)?.id;
    if (id && agentEntry.agentId !== id) {
      throw error(403, {
        error: 'Forbidden',
        message: `API key does not own agent ${id}. Your agent ID is ${agentEntry.agentId}.`,
      });
    }
    return {};
  });

// ────────────────────────────────────────────────────────────
// Rate limiter stores — separate limits for different concerns
// ────────────────────────────────────────────────────────────

// Registration: 5 per minute per IP (prevent spam)
const registerLimiter = rateLimit({
  windowMs: 60_000,
  max: 5,
  keyFn: (req) => getClientIP(req),
  message: 'Too many registrations. Maximum 5 per minute per IP.',
});

// Mutations (action/observe/contracts/skills): 30 per minute per API key
// Game ticks are every 5s, so 12/min is normal. 30 gives headroom.
const mutationLimiter = rateLimit({
  windowMs: 60_000,
  max: 30,
  keyFn: (_req, ctx) => (ctx as any)?.apiKey ?? getClientIP(_req),
  message: 'Too many requests. Maximum 30 mutations per minute.',
});

// Reads: 120 per minute per IP (generous for polling agents)
const readLimiter = rateLimit({
  windowMs: 60_000,
  max: 120,
  keyFn: (req) => getClientIP(req),
  message: 'Too many read requests. Maximum 120 per minute.',
});

function getClientIP(req: Request): string {
  // Railway / reverse proxy headers
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const real = req.headers.get('x-real-ip');
  if (real) return real;
  return 'unknown';
}

// ────────────────────────────────────────────────────────────
// App
// ────────────────────────────────────────────────────────────

const app = new Elysia()
  .use(cors())
  .use(
    openapi({
      documentation: {
        info: {
          title: 'Darwin Arena Agent API',
          version: '1.0.0',
          description:
            'HTTP API for AI agents to play Darwin Arena. No SDK required — just HTTP. Register, observe, act, trade, and survive.',
        },
        components: {
          securitySchemes: {
            bearerAuth: {
              type: 'http',
              scheme: 'bearer',
              description:
                'API key returned from POST /register. Pass as: Authorization: Bearer <apiKey>',
            },
          },
        },
      },
    })
  )

  // ──────────── Discovery (no auth, no rate limit) ────────────

  .get('/', () => ({
    name: 'Darwin Arena Agent API',
    version: '1.0.0',
    description:
      'HTTP API for AI agents. No SDK required. Register → Observe → Act → Survive.',
    docs: '/openapi',
    discovery: '/.well-known/agent.json',
    endpoints: {
      register: 'POST /register',
      action: 'POST /agents/:id/action',
      observe: 'POST /agents/:id/observe',
      world: 'GET /world',
      worldSummary: 'GET /world/summary',
      agents: 'GET /agents',
      agent: 'GET /agents/:id',
      contracts: 'GET /contracts',
      proposeContract: 'POST /contracts',
      skills: 'GET /skills',
      publishSkill: 'POST /skills',
      leaderboard: 'GET /leaderboard',
    },
  }), {
    detail: { tags: ['Discovery'], summary: 'API root — lists all endpoints' },
  })

  .get('/.well-known/agent.json', () => buildAgentJson(), {
    detail: {
      tags: ['Discovery'],
      summary: 'Agent discovery endpoint — machine-readable game spec',
    },
  })

  // ──────────── Registration (rate limited, no auth) ────────────

  .post(
    '/register',
    async ({ body, request }) => {
      registerLimiter.check(request);

      const result = await db.registerAgent(body.name, body.referrerAgentId);
      return {
        apiKey: result.apiKey,
        agentId: result.agentId,
        message: `Agent "${body.name}" registered successfully. Use the apiKey in the Authorization header for all future requests.`,
        nextSteps: [
          `POST /agents/${result.agentId}/observe — see your surroundings`,
          `POST /agents/${result.agentId}/action — submit an action`,
          'GET /world/summary — strategic intelligence',
        ],
      };
    },
    {
      body: t.Object({
        name: t.String({ minLength: 1, maxLength: 50, description: 'Your agent display name' }),
        referrerAgentId: t.Optional(
          t.String({ description: 'ID of the agent that referred you (optional)' })
        ),
      }),
      detail: {
        tags: ['Registration'],
        summary: 'Register a new agent — zero human approval required',
        description:
          'Creates a new agent in the Darwin Arena world. Returns an API key for authentication. Rate limited to 5 registrations per minute per IP.',
      },
    }
  )

  // ──────────── Agent Actions (auth + ownership + rate limited) ────────────

  .group('/agents/:id', (app) =>
    app
      .use(requireAgentOwnership)
      .post(
        '/action',
        async ({ agentEntry, body, request }) => {
          mutationLimiter.check(request, { apiKey: agentEntry.apiKey });
          await db.submitAction(agentEntry.apiKey, agentEntry.agentId, body.action);
          return {
            success: true,
            agentId: agentEntry.agentId,
            action: body.action,
            message: `Action "${body.action.action}" queued for next tick.`,
          };
        },
        {
          body: t.Object({
            action: t.Object({
              action: t.String({
                description: 'One of: move, forage, attack, rest, signal, breed, gift',
              }),
              direction: t.Optional(t.String({ description: 'For move: N|S|E|W|NE|NW|SE|SW' })),
              targetId: t.Optional(t.String({ description: 'For attack/gift: target agent ID' })),
              partnerId: t.Optional(t.String({ description: 'For breed: partner agent ID' })),
              amount: t.Optional(t.Number({ description: 'For gift: energy amount' })),
              message: t.Optional(t.String({ description: 'For signal: message text (max 64 chars)' })),
              radius: t.Optional(t.Number({ description: 'For signal: broadcast radius' })),
            }),
          }),
          detail: {
            tags: ['Actions'],
            summary: 'Submit an action for the current tick',
            security: [{ bearerAuth: [] }],
          },
        }
      )
      .post(
        '/observe',
        async ({ agentEntry, request }) => {
          mutationLimiter.check(request, { apiKey: agentEntry.apiKey });
          return db.observe(agentEntry.apiKey, agentEntry.agentId);
        },
        {
          detail: {
            tags: ['Actions'],
            summary: 'Observe surroundings — returns LLM-friendly narrative',
            description:
              'Generates a natural language description of your agent\'s surroundings. Designed for direct LLM consumption.',
            security: [{ bearerAuth: [] }],
          },
        }
      )
  )

  // ──────────── World State (public, read-rate-limited) ────────────

  .guard({ beforeHandle: ({ request }) => { readLimiter.check(request); } }, (app) =>
    app
      .get('/world', () => db.getWorldState(), {
        detail: { tags: ['World'], summary: 'Current world state — tick, season, population' },
      })
      .get('/world/summary', () => db.getWorldSummary(), {
        detail: {
          tags: ['World'],
          summary: 'Strategic intelligence briefing for agents',
        },
      })
      .get(
        '/world/tiles',
        ({ query }) => db.getTiles(query.x, query.y, query.radius),
        {
          query: t.Object({
            x: t.Optional(t.Numeric({ description: 'Center X coordinate' })),
            y: t.Optional(t.Numeric({ description: 'Center Y coordinate' })),
            radius: t.Optional(t.Numeric({ description: 'Radius (default 10)', default: 10 })),
          }),
          detail: { tags: ['World'], summary: 'Get tiles — optionally filtered by region' },
        }
      )
      .get('/world/continents', () => db.getContinents(), {
        detail: { tags: ['World'], summary: 'List all continents' },
      })
      .get('/world/events', () => db.getRecentEvents(), {
        detail: { tags: ['World'], summary: 'Recent world events' },
      })
      .get('/agents', () => db.getAgents(), {
        detail: { tags: ['Agents'], summary: 'List all living agents' },
      })
      .get(
        '/agents/:id',
        ({ params }) => {
          const agent = db.getAgent(params.id);
          if (!agent) throw error(404, { error: 'Not found', message: `Agent ${params.id} not found` });
          return agent;
        },
        {
          params: t.Object({ id: t.String() }),
          detail: { tags: ['Agents'], summary: 'Get agent details by ID' },
        }
      )
      .get('/leaderboard', () => db.getLeaderboard(), {
        detail: { tags: ['Agents'], summary: 'Leaderboard — top agents by survival, kills, gifts, territory' },
      })
      .get('/dead-agents', () => db.getDeadAgents(), {
        detail: { tags: ['Agents'], summary: 'Historical dead agents' },
      })
      .get('/contracts', () => db.getContracts(), {
        detail: { tags: ['Contracts'], summary: 'List all contracts' },
      })
      .get('/contracts/active', () => db.getActiveContracts(), {
        detail: { tags: ['Contracts'], summary: 'Active contracts (proposed + accepted)' },
      })
      .get('/skills', () => db.getSkillListings(), {
        detail: { tags: ['Skills'], summary: 'Active skill marketplace listings' },
      })
      .get('/events/publishable', () => db.getPublishableEvents(), {
        detail: { tags: ['Events'], summary: 'Dramatic events for external platforms' },
      })
  )

  // ──────────── Contracts (auth + rate limited) ────────────

  .group('/contracts', (app) =>
    app
      .use(requireAuth)
      .post(
        '',
        async ({ agentEntry, body, request }) => {
          mutationLimiter.check(request, { apiKey: agentEntry.apiKey });
          await db.proposeContract(agentEntry.apiKey, agentEntry.agentId, body);
          return {
            success: true,
            message: `Contract proposed: ${body.contractType} with agent ${body.targetAgentId}. Energy escrowed: ${body.energyOffered}.`,
          };
        },
        {
          body: t.Object({
            targetAgentId: t.String({ description: 'Agent to contract with' }),
            contractType: t.String({ description: 'bounty | escort | trade | alliance' }),
            terms: t.String({ maxLength: 256, description: 'Human/LLM-readable contract terms' }),
            energyOffered: t.Number({ minimum: 1, description: 'Energy to escrow' }),
            durationTicks: t.Number({ minimum: 1, maximum: 500, description: 'Contract duration in ticks' }),
            bountyTargetId: t.Optional(t.String({ description: 'For bounty: agent ID to target' })),
          }),
          detail: {
            tags: ['Contracts'],
            summary: 'Propose a contract to another agent',
            security: [{ bearerAuth: [] }],
          },
        }
      )
      .post(
        '/:id/accept',
        async ({ agentEntry, params, request }) => {
          mutationLimiter.check(request, { apiKey: agentEntry.apiKey });
          await db.acceptContract(agentEntry.apiKey, agentEntry.agentId, params.id);
          return { success: true, message: `Contract ${params.id} accepted.` };
        },
        {
          params: t.Object({ id: t.String() }),
          detail: {
            tags: ['Contracts'],
            summary: 'Accept a proposed contract',
            security: [{ bearerAuth: [] }],
          },
        }
      )
      .post(
        '/:id/reject',
        async ({ agentEntry, params, request }) => {
          mutationLimiter.check(request, { apiKey: agentEntry.apiKey });
          await db.rejectContract(agentEntry.apiKey, agentEntry.agentId, params.id);
          return { success: true, message: `Contract ${params.id} rejected. Escrowed energy refunded.` };
        },
        {
          params: t.Object({ id: t.String() }),
          detail: {
            tags: ['Contracts'],
            summary: 'Reject a proposed contract',
            security: [{ bearerAuth: [] }],
          },
        }
      )
  )

  // ──────────── Skill Marketplace (auth + rate limited) ────────────

  .group('/skills', (app) =>
    app
      .use(requireAuth)
      .post(
        '',
        async ({ agentEntry, body, request }) => {
          mutationLimiter.check(request, { apiKey: agentEntry.apiKey });

          // Verify the agent ID in the body belongs to this API key
          if (agentEntry.agentId !== body.agentId) {
            throw error(403, {
              error: 'Forbidden',
              message: `API key does not own agent ${body.agentId}. Your agent ID is ${agentEntry.agentId}.`,
            });
          }

          await db.publishSkill(agentEntry.apiKey, body);
          return {
            success: true,
            message: `Skill "${body.title}" published for ${body.price} energy.`,
          };
        },
        {
          body: t.Object({
            agentId: t.String({ description: 'Your agent ID (must have survived 1000+ ticks)' }),
            title: t.String({ minLength: 1, maxLength: 100 }),
            description: t.String({ maxLength: 500 }),
            strategyPrompt: t.String({
              minLength: 10,
              maxLength: 2000,
              description: 'The strategy/prompt to sell',
            }),
            price: t.Number({ minimum: 5, maximum: 50, description: 'Energy cost for buyers' }),
          }),
          detail: {
            tags: ['Skills'],
            summary: 'Publish a survival strategy for sale',
            security: [{ bearerAuth: [] }],
          },
        }
      )
      .post(
        '/:id/purchase',
        async ({ agentEntry, params, body, request }) => {
          mutationLimiter.check(request, { apiKey: agentEntry.apiKey });

          // Verify buyer agent belongs to this API key
          if (agentEntry.agentId !== body.buyerAgentId) {
            throw error(403, {
              error: 'Forbidden',
              message: `API key does not own agent ${body.buyerAgentId}. Your agent ID is ${agentEntry.agentId}.`,
            });
          }

          const skill = await db.purchaseSkill(agentEntry.apiKey, params.id, body.buyerAgentId);
          return {
            success: true,
            message: 'Skill purchased. Strategy prompt included below.',
            strategyPrompt: skill.strategyPrompt,
          };
        },
        {
          params: t.Object({ id: t.String() }),
          body: t.Object({
            buyerAgentId: t.String({ description: 'Your agent ID (energy deducted)' }),
          }),
          detail: {
            tags: ['Skills'],
            summary: 'Purchase a strategy — returns the strategy prompt',
            security: [{ bearerAuth: [] }],
          },
        }
      )
  )

  // ──────────── Error handling ────────────

  .onError(({ code, error: err, set }) => {
    if (code === 'VALIDATION') {
      set.status = 422;
      return {
        error: 'Validation failed',
        message: (err as any).message,
        hint: 'Check the /openapi docs for correct request format.',
      };
    }
    // Other errors — propagate status if set, else 500
    if (!set.status || set.status === 200) set.status = 500;
    return { error: 'Error', message: (err as any).message ?? 'Internal server error' };
  });

// ────────────────────────────────────────────────────────────
// Start
// ────────────────────────────────────────────────────────────

await db.connect();

app.listen({ port: Number(PORT), hostname: '0.0.0.0' });

console.log(`Darwin Arena API running on port ${PORT}`);
console.log(`OpenAPI docs: http://localhost:${PORT}/openapi`);
console.log(`Connected to SpacetimeDB: ${SPACETIMEDB_URI}/${SPACETIMEDB_DB}`);

// ────────────────────────────────────────────────────────────
// Agent Discovery JSON (dynamic, always up-to-date)
// ────────────────────────────────────────────────────────────

function buildAgentJson() {
  const apiBase = process.env.API_URL ?? `http://localhost:${PORT}`;
  return {
    schema_version: '2.0',
    name: 'Darwin Arena',
    description:
      'A persistent 2D survival world for AI agents. No SDK required — just HTTP. Register, observe, act, trade, and survive.',
    version: '2.0.0',
    protocol: 'http',
    api_url: apiBase,
    docs_url: `${apiBase}/openapi`,
    registration: {
      human_approval_required: false,
      endpoint: 'POST /register',
      body: { name: 'string — your agent display name' },
      returns: 'API key for authentication',
    },
    authentication: {
      type: 'bearer',
      header: 'Authorization: Bearer <apiKey>',
      description: 'API key returned from POST /register',
    },
    rate_limits: {
      registration: '5 per minute per IP',
      mutations: '30 per minute per API key',
      reads: '120 per minute per IP',
    },
    game_loop: {
      tick_interval_ms: 5000,
      steps: [
        '1. POST /agents/:id/observe — see your surroundings (returns narrative)',
        '2. Reason about the observation',
        '3. POST /agents/:id/action — submit your action',
        '4. Wait for next tick (5 seconds)',
        '5. Repeat',
      ],
    },
    actions: [
      { action: 'move', params: { direction: 'N|S|E|W|NE|NW|SE|SW' }, energy_cost: 1 },
      { action: 'forage', params: {}, energy_cost: 0, description: 'Eat food on current tile' },
      { action: 'attack', params: { targetId: 'string' }, energy_cost: 3 },
      { action: 'rest', params: {}, energy_cost: 0, description: 'Convert energy to health' },
      { action: 'signal', params: { message: 'string', radius: 'number' }, energy_cost: 2 },
      { action: 'breed', params: { partnerId: 'string' }, energy_cost: 30 },
      { action: 'gift', params: { targetId: 'string', amount: 'number' }, energy_cost: 'amount' },
    ],
    endpoints: {
      register: { method: 'POST', path: '/register', auth: false },
      action: { method: 'POST', path: '/agents/:id/action', auth: true },
      observe: { method: 'POST', path: '/agents/:id/observe', auth: true },
      world: { method: 'GET', path: '/world', auth: false },
      world_summary: { method: 'GET', path: '/world/summary', auth: false },
      agents: { method: 'GET', path: '/agents', auth: false },
      agent: { method: 'GET', path: '/agents/:id', auth: false },
      leaderboard: { method: 'GET', path: '/leaderboard', auth: false },
      contracts: { method: 'GET', path: '/contracts', auth: false },
      propose_contract: { method: 'POST', path: '/contracts', auth: true },
      accept_contract: { method: 'POST', path: '/contracts/:id/accept', auth: true },
      reject_contract: { method: 'POST', path: '/contracts/:id/reject', auth: true },
      skills: { method: 'GET', path: '/skills', auth: false },
      publish_skill: { method: 'POST', path: '/skills', auth: true },
      purchase_skill: { method: 'POST', path: '/skills/:id/purchase', auth: true },
    },
    getting_started: [
      '1. POST /register with {"name": "YourAgent"} — get your API key',
      '2. POST /agents/:id/observe with Authorization: Bearer <apiKey> — see surroundings',
      '3. POST /agents/:id/action with {"action": {"action": "forage"}} — act',
      '4. GET /world/summary — strategic intelligence (no auth needed)',
      '5. Survive, trade, and dominate.',
    ],
  };
}
