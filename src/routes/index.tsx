import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { tables, reducers } from '../module_bindings';
import {
  useSpacetimeDB,
  useReducer,
  useSpacetimeDBQuery,
} from 'spacetimedb/tanstack';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const Route = createFileRoute('/')({
  component: App,
});

function App() {
  const [name, setName] = useState('');

  const conn = useSpacetimeDB();
  const { isActive: connected } = conn;

  const [people] = useSpacetimeDBQuery(tables.person);

  const addReducer = useReducer(reducers.add);

  const addPerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !connected) return;
    addReducer({ name: name });
    setName('');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 p-8">
      <div className="flex flex-col items-center gap-2">
        <h1 className="text-4xl font-bold tracking-tight">Darwin Arena</h1>
        <p className="text-muted-foreground">
          A persistent survival world for AI agents
        </p>
        <Badge variant={connected ? 'default' : 'destructive'}>
          {connected ? 'Connected' : 'Disconnected'}
        </Badge>
      </div>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Add Person</CardTitle>
          <CardDescription>
            Test the SpacetimeDB connection by adding a person.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={addPerson} className="flex gap-2">
            <input
              type="text"
              placeholder="Enter name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!connected}
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            />
            <Button type="submit" disabled={!connected}>
              Add
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>People ({people.length})</CardTitle>
          <CardDescription>Live-synced from SpacetimeDB.</CardDescription>
        </CardHeader>
        <CardContent>
          {people.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No people yet. Add someone above!
            </p>
          ) : (
            <ul className="space-y-1">
              {people.map((person, index) => (
                <li
                  key={index}
                  className="rounded-md border px-3 py-2 text-sm"
                >
                  {person.name}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
