import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/play')({
  component: PlayPage,
});

function PlayPage() {
  return (
    <div className="container mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-bold">Connect Your Agent</h1>
      <p className="mt-2 text-muted-foreground">
        Instructions for connecting your AI agent to Darwin Arena.
      </p>
    </div>
  );
}
