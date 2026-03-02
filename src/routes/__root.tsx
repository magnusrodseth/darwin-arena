/// <reference types="vite/client" />
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router';
import { QueryClient } from '@tanstack/react-query';
import appCss from '@/styles.css?url';
import { DevErrorFallback } from '@/components/DevErrorFallback';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { title: 'Darwin Arena' },
      ],
      links: [{ rel: 'stylesheet', href: appCss }],
    }),
    component: RootComponent,
    errorComponent: DevErrorFallback,
  }
);

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/watch', label: 'Watch' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/play', label: 'Play' },
  { to: '/docs', label: 'Docs' },
] as const;

function RootComponent() {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <header className="border-b border-border">
          <nav className="container mx-auto flex h-16 items-center gap-6 px-4">
            <Link
              to="/"
              className="text-lg font-bold tracking-tight hover:text-primary"
            >
              Darwin Arena
            </Link>
            <div className="flex items-center gap-4">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="text-sm text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
                  activeProps={{ className: 'active text-foreground' }}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>
        </header>
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
