# 📬 Briefkasten

![GitHub](https://img.shields.io/badge/License-MIT-brightgreen?style=for-the-badge&color=black)
[![Demo](https://img.shields.io/badge/demo-click%20here-brightgreen?style=for-the-badge&color=black)](https://briefkastenhq.com)
[![Demo](https://img.shields.io/badge/docs-click%20here-brightgreen?style=for-the-badge&color=black)](https://docs.briefkastenhq.com)

> [!NOTE]
> This is **Briefkasten v2**, a complete rewrite in SvelteKit. The previous version (v1) is available on the [`v1` branch](https://github.com/ndom91/briefkasten/tree/v1).
>
> If you were using the cloud instance, all of your data has been migrated to the new instance available at the same URL as before.

## Run locally

Briefkasten is a monorepo with a SvelteKit web app in `apps/web` and a Hono API worker in `apps/backend`. Use Node.js 24, pnpm 11.6.0, and PostgreSQL. The API worker also needs an S3-compatible object store for bookmark screenshots.

1. Clone the repository and install dependencies from the root.

   ```sh
   git clone https://github.com/ervinaanggraini/briefkasten.git
   cd briefkasten
   pnpm install --frozen-lockfile
   ```

2. Create each app's environment file.

   ```sh
   cp -n apps/web/.env.example apps/web/.env
   cp -n apps/backend/.env.example apps/backend/.env
   openssl rand -base64 33
   ```

   - Create an empty PostgreSQL database for a new setup and set `DATABASE_URL` in both files. A local connection string might look like `postgresql://postgres:postgres@localhost:5432/briefkasten`.
   - Set `BETTER_AUTH_SECRET` to the generated value in both files. Set `BETTER_AUTH_URL=http://localhost:3000` in both and `ORIGIN=http://localhost:3000` in the web file.
   - Set `PUBLIC_WORKER_URL=http://localhost:8000` in the web file and `PORT=8000` in the backend file. Configure `BUCKET_NAME`, `BUCKET_ACCESS_KEY`, `BUCKET_SECRET_KEY`, `BUCKET_URL`, and `BUCKET_PUBLIC_URL` for the backend.
   - To work on the web app by itself, set `PUBLIC_WORKER_URL=` and use `pnpm dev:web`. Screenshot generation and feed jobs require the worker.

3. Apply the migrations, generate both Prisma clients, and start development.

   ```sh
   pnpm db:deploy
   pnpm db:generate
   pnpm dev
   ```

   Open `http://localhost:3000` and create an account with email and password. For a production build, run `pnpm build` and then `pnpm start`.

> [!NOTE]
> If your existing database already has the `0_init` schema and is missing Prisma migration history, run `pnpm --filter sveltekasten-web exec prisma migrate resolve --applied 0_init` once before `pnpm db:deploy`. The deploy command applies any pending migrations.

## 🐋 Docker

You can run the entire stack yourself via Docker, there are multiple variants depending on if you want to self-host everything or want to rely on some cloud services.

- `docker-compose.yml` - Containers for the frontend and backend components of the application
- `docker-compose.storage.yml` - Additional `postgres` and `rustfs` containers for a database and S3-compatible object storage. You can skip these if you want to use a hosted database provider and an object storage provider, for example.

1. Run web and backend in the background

```sh
docker compose up -d
```

2. Run web and backend and additional database and object storage containers

```sh
docker compose -f docker-compose.yml -f docker-compose.storage.yml up -d
```

3. Run web and backend containers with local code mounted in for development

```sh
docker compose -f docker-compose.local-dev.yml up -d
```

4. Initialize the database

For a fresh database in the bundled `database` container, apply the SQL migrations in order.

```sh
for migration in apps/web/prisma/migrations/*/migration.sql; do
  docker compose -f docker-compose.yml -f docker-compose.storage.yml exec -T database \
    psql -v ON_ERROR_STOP=1 -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-briefkasten}" \
    < "$migration" || break
done
```

For an existing database initialized by this SQL loop, record each applied migration with Prisma's `migrate resolve --applied`. For a database accessible from the host, set the connection string in `apps/web/.env` and run `pnpm db:deploy` from the checkout to apply and track migrations.

## Contributing

### Develop a feature

1. Update `main` and branch from it.

   ```sh
   git switch main
   git pull --ff-only
   git switch -c feat/short-description
   ```

2. Implement the feature in the web app or API worker as appropriate. If it changes a shared Prisma model, update both schema files and add the migration under `apps/web/prisma/migrations`. Run `pnpm db:generate` after editing the schemas.
3. Test the changed behavior locally and run the relevant checks from the root.

   ```sh
   pnpm lint
   pnpm format:check
   pnpm --filter sveltekasten-web check
   pnpm --filter sveltekasten-backend test:coverage
   python3 -m unittest discover -s .github/scripts/tests
   pnpm build
   ```

### Open a pull request

1. Stage and commit your changes.

   ```sh
   git add path/to/changed-file
   git commit -m "Add a short description of the change"
   ```

2. If you have push access to the project repository, push the feature branch to `origin`.

   ```sh
   git push -u origin feat/short-description
   ```

   Otherwise, create a fork on GitHub, add it as a remote, and push to it.

   ```sh
   git remote add fork https://github.com/YOUR-USERNAME/briefkasten.git
   git push -u fork feat/short-description
   ```

3. On GitHub, open a pull request from your feature branch into `ervinaanggraini/briefkasten:main`. Describe what changed and how you tested it. Include screenshots for UI changes and migration steps for schema changes.
4. Review the GitHub Actions results and address reviewer feedback by pushing more commits to the same branch.

## 📝 License

MIT
