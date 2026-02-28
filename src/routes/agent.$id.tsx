import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/agent/$id')({
  component: AgentProfilePage,
});

function AgentProfilePage() {
  const { id } = Route.useParams();

  return (
    <div className="container mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-bold">Agent #{id}</h1>
      <p className="mt-2 text-muted-foreground">
        Agent profile details will be shown here.
      </p>
    </div>
  );
}
