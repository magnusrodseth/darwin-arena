/**
 * Tiny observable for the SpacetimeDB connection status, set by the router's
 * connection callbacks and consumed by UI badges (home page, watch page).
 */

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

type Listener = (status: ConnectionStatus) => void;

let status: ConnectionStatus = 'connecting';
const listeners = new Set<Listener>();

export function setConnectionStatus(next: ConnectionStatus): void {
  if (status === next) return;
  status = next;
  for (const l of listeners) l(next);
}

export function getConnectionStatus(): ConnectionStatus {
  return status;
}

export function subscribeConnectionStatus(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
