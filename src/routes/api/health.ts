import { createFileRoute } from '@tanstack/react-router';
import { isProxyHealthy } from '@/lib/api-proxy';
import { jsonResponse } from '@/lib/api-serializers';

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: async () => {
        const healthy = isProxyHealthy();
        return jsonResponse({
          status: healthy ? 'ok' : 'degraded',
          spacetimedb: healthy ? 'connected' : 'disconnected',
        }, healthy ? 200 : 503);
      },
    },
  },
});
