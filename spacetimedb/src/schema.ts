import { schema, table, t } from 'spacetimedb/server';

const spacetimedb = schema({
  person: table({ public: true }, { name: t.string() }),
});

export default spacetimedb;
