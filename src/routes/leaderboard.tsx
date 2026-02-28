import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/leaderboard')({
  component: LeaderboardPage,
});

function LeaderboardPage() {
  return (
    <div className="container mx-auto max-w-4xl p-8">
      <h1 className="text-2xl font-bold">Leaderboard</h1>
      <p className="mt-2 text-muted-foreground">
        Rankings and leaderboard categories will be displayed here.
      </p>
    </div>
  );
}
