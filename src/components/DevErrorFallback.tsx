import type { ErrorComponentProps } from '@tanstack/react-router';

export function DevErrorFallback({ error, reset }: ErrorComponentProps) {
  const isDev = import.meta.env.DEV;
  const message =
    error instanceof Error ? error.message : 'An unknown error occurred';
  const stack = error instanceof Error ? error.stack : undefined;

  return (
    <div className="mx-auto max-w-3xl p-8">
      <div className="rounded-lg border border-destructive/50 bg-destructive/5 p-6">
        <h2 className="text-lg font-semibold text-destructive">
          Something went wrong
        </h2>
        <p className="mt-2 text-sm text-foreground">{message}</p>

        {isDev && stack && (
          <pre className="mt-4 max-h-96 overflow-auto rounded bg-muted p-4 text-xs leading-relaxed text-muted-foreground">
            {stack}
          </pre>
        )}

        <button
          onClick={reset}
          className="mt-4 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}
