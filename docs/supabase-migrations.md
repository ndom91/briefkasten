# Supabase migrations in CD

The release CD workflow builds and verifies the web deployment package, then
runs `prisma migrate deploy` from `apps/web` before deploying to Azure. It calls
the installed Prisma CLI directly to avoid another dependency install after
packaging. A missing migration secret or failed migration stops the deployment.

The root script delegates to `sveltekasten-web` and runs `prisma migrate deploy`.
The committed migration history is in `apps/web/prisma/migrations`. Both apps
share the database; do not run a second migration history from the backend.
`db:generate` only generates the Prisma client and does not migrate the database.

## Configure the connection

1. In Supabase, open **Connect** and copy the **Session pooler** connection
   (port 5432). This is suitable for IPv4 runners. A direct connection is also
   suitable if the runner can reach it; direct endpoints can require IPv6.
2. Use the database password, URL-encode special characters in the password,
   and retain the SSL settings required by the connection. Do not use the
   transaction-mode pooler on port 6543 for this step.
3. In GitHub, open **Settings > Secrets and variables > Actions** and create a
   repository secret named `SUPABASE_MIGRATION_URL` with the full connection URL.
   Use the same database and application schema used by the deployed apps.

CD maps this secret to `DIRECT_URL` only for the migration step. The existing
`apps/web/prisma.config.ts` prefers `DIRECT_URL` over `DATABASE_URL`. Azure app
settings are not automatically available on GitHub Actions runners.
Do not put the connection URL in a workflow, log, PR, screenshot, or repository.

## Check existing tables before merging

An existing database populated with `db push` or manual SQL may have tables but
no Prisma migration history. Do not merge/activate migration CD until this is
resolved. In Supabase SQL Editor, first run this read-only query:

```sql
SELECT to_regclass('public._prisma_migrations') AS migration_history;
```

If it returns a table name, inspect its records:

```sql
SELECT migration_name, started_at, finished_at, rolled_back_at
FROM public._prisma_migrations
ORDER BY started_at;
```

- For a new, empty application schema, `migrate deploy` applies the committed
  migrations normally.
- If the committed migrations are already recorded as successfully applied,
  Prisma skips them and applies pending migrations.
- If application tables exist but history is missing, compare the database
  schema to `apps/web/prisma/migrations/0_init/migration.sql` and review the
  differences before baselining. Only after confirming an exact match should
  a maintainer mark `0_init` as applied using Prisma's documented baseline
  procedure. Never automatically mark migrations as applied based only on the
  existence of tables; doing so can hide missing columns, indexes, or constraints.
- Investigate incomplete or failed migration records before retrying. Do not
  use `migrate reset`, `migrate dev`, or `db push` to repair production in CD.

The workflow does not baseline an existing database or change migration history
automatically. See the official [Prisma baseline guide](https://www.prisma.io/docs/orm/prisma-migrate/workflows/baselining)
and [Supabase Prisma guide](https://supabase.com/docs/guides/database/prisma).

## Verify a release deployment

In **Actions > CD**, open **Apply Supabase database migrations**. It must succeed
before **Deploy to Azure Web App** runs. Check the applied migration names in
`_prisma_migrations` and verify login and a bookmark read/write with a test account.
Re-running the release skips migrations already recorded as applied; it does
not roll back the database if a later Azure deployment fails.

Review SQL and take an appropriate backup before schema changes. A migration
can affect the running old application before the new application is deployed,
so changes must remain compatible during that interval. Publish another release
to pick up a new workflow; rerunning an old release is not a way to select new
workflow code or new migration files.
