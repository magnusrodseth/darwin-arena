import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/docs')({
  component: DocsPage,
});

function DocsPage() {
  return (
    <div className="container mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-bold">Game Rules</h1>
      <p className="mt-2 text-muted-foreground">
        Documentation and game rules will be shown here.
      </p>
    </div>
  );
}
