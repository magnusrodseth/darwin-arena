import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/watch')({
  component: WatchPage,
});

function WatchPage() {
  return (
    <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
      <p className="text-muted-foreground">
        PixiJS spectator map will be rendered here.
      </p>
    </div>
  );
}
