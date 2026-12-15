<div align="center">
  <img src="apps/web/static/favicon/android-chrome-192x192.png" alt="" width="88" height="88">
  <h1>Briefkasten</h1>
  <p><strong>A personal dashboard for bookmarks and RSS feeds</strong></p>
  <p>Save links for later, organize your reading list, and follow the sites you care about.</p>
  <p>
    <a href="https://docs.google.com/document/d/15Gud9-h9a7PnRkyyZWMuKgXccaRdF9rcQVr7cE-D2CM/edit?tab=t.0">
      <img src="https://img.shields.io/badge/DOKUMENTASI_PROYEK-Buka_Google_Docs-4285F4?style=for-the-badge&amp;logo=googledocs&amp;logoColor=white" alt="Buka Dokumentasi Proyek (Google Docs)">
    </a>
  </p>
  <p>
    <a href="https://docs.google.com/document/d/15Gud9-h9a7PnRkyyZWMuKgXccaRdF9rcQVr7cE-D2CM/edit?tab=t.0"><strong>📄 Dokumentasi Proyek</strong></a> ·
    <a href="https://briefkastenhq.com">Upstream demo</a> ·
    <a href="https://docs.briefkastenhq.com">Upstream documentation</a> ·
    <a href="#features">Features</a> ·
    <a href="#getting-started">Local setup</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#contributing">Contributing</a>
  </p>
</div>

<p align="center">
  <img src="https://img.shields.io/badge/SvelteKit-web-FF3E00?style=flat-square&amp;logo=svelte&amp;logoColor=white" alt="SvelteKit web app">
  <img src="https://img.shields.io/badge/Hono-API-E36002?style=flat-square&amp;logo=hono&amp;logoColor=white" alt="Hono API">
  <img src="https://img.shields.io/badge/PostgreSQL-database-4169E1?style=flat-square&amp;logo=postgresql&amp;logoColor=white" alt="PostgreSQL database">
  <img src="https://img.shields.io/badge/pnpm-11.6.0-C96800?style=flat-square&amp;logo=pnpm&amp;logoColor=white" alt="pnpm 11.6.0">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-238636?style=flat-square" alt="MIT license"></a>
</p>

> [!IMPORTANT]
> ### 📄 Dokumentasi Lengkap Proyek (Google Docs)
> **[👉 Buka Dokumentasi Proyek di Google Docs](https://docs.google.com/document/d/15Gud9-h9a7PnRkyyZWMuKgXccaRdF9rcQVr7cE-D2CM/edit?tab=t.0)**

<a name="features"></a>

## ✨ Features

| Feature                    | What you can do                                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 🔖 **Bookmarks**           | Save URLs with Quick Add, let Briefkasten fill in available page metadata, and open a screenshot preview when the worker is running. |
| 🏷️ **Organization**        | Assign categories and tags, search your collection, and move links to the archive.                                                   |
| 📡 **RSS reader**          | Subscribe to feeds in Settings, filter for unread entries, and mark a feed's entries as read together.                               |
| 📥 **Import and export**   | Import HTML bookmarks from Chrome or Pocket and export your collection from Settings.                                                |
| 🎧 **Reading tools**       | Try experimental article summarization and text-to-speech. Settings let you choose browser-based or server-side speech generation.   |
| ⌨️ **Keyboard navigation** | Open Quick Add, search, or jump to the bookmarks and feeds views without leaving the keyboard.                                       |
| 🔐 **Accounts**            | Sign up and sign in with email and password.                                                                                         |

## 🖼️ Preview

<table>
  <tr>
    <th>RSS reader on desktop</th>
    <th>Dashboard on mobile</th>
  </tr>
  <tr>
    <td><img src="apps/web/static/screenshots/app1-feed.png" alt="RSS reader with an expanded article, audio controls, and feed filters" width="560"></td>
    <td><img src="apps/web/static/screenshots/1_dashboard.webp" alt="Mobile dashboard with recent bookmarks and unread feed entries" width="210"></td>
  </tr>
</table>

> [!NOTE]
> This repository is based on **Briefkasten v2**, the SvelteKit rewrite. The original version is available on the upstream [`v1` branch](https://github.com/ndom91/briefkasten/tree/v1).
> The upstream project migrated its hosted data to v2 at the same demo URL.

<a name="getting-started"></a>

## 🚀 Getting started

### 1. Check the prerequisites

| Requirement                        | Used for                                                                                    |
| ---------------------------------- | ------------------------------------------------------------------------------------------- |
| **Git**                            | Cloning the project and identifying the current revision in the web build                   |
| **Node.js 24** and **pnpm 11.6.0** | Installing dependencies, running development servers, and building both apps                |
| **PostgreSQL**                     | Storing accounts, bookmarks, categories, tags, and feeds. Use a local or hosted database.   |
| **S3-compatible storage**          | Running the API worker and serving screenshot previews. Web-only development can skip this. |
| **OpenSSL**                        | Generating an authentication secret in the example below                                    |

### 2. Clone and install

```sh
git clone https://github.com/ervinaanggraini/briefkasten.git
cd briefkasten
node --version
pnpm --version
pnpm install --frozen-lockfile
```

### 3. Configure the environment

Create an empty PostgreSQL database named `briefkasten`, or use an empty database on your hosted PostgreSQL instance. From the repository root, copy the environment templates if the files are missing and generate one shared secret.

```sh
test -e apps/web/.env || cp apps/web/.env.example apps/web/.env
test -e apps/backend/.env || cp apps/backend/.env.example apps/backend/.env
openssl rand -base64 33
```

In [`apps/web/.env.example`](apps/web/.env.example) and [`apps/backend/.env.example`](apps/backend/.env.example), you can see all the template keys. Edit the two copied `.env` files using the local values below. Replace placeholders with your own connection strings and credentials. Keep the real values in your local files.

**`apps/web/.env`**

```dotenv
NODE_ENV=development
ORIGIN=http://localhost:3000
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=REPLACE_WITH_GENERATED_SECRET
DATABASE_URL="postgresql://postgres:DB_PASSWORD@localhost:5432/briefkasten"
PUBLIC_WORKER_URL=http://localhost:8000
EDGE_AI_KEY=
```

**`apps/backend/.env`**

```dotenv
NODE_ENV=development
PORT=8000
QUEUE_WORKERS=2
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=REPLACE_WITH_GENERATED_SECRET
DATABASE_URL="postgresql://postgres:DB_PASSWORD@localhost:5432/briefkasten"
BUCKET_NAME=briefkasten-screenshots
BUCKET_ACCESS_KEY=REPLACE_WITH_ACCESS_KEY
BUCKET_SECRET_KEY=REPLACE_WITH_SECRET_KEY
BUCKET_URL=https://s3.example.com
BUCKET_PUBLIC_URL=https://images.example.com/briefkasten-screenshots
```

| Setting                                                                                | How to choose the value                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                                         | Point both services at the same database. URL-encode special characters in the database password.                                                                                                                                                                            |
| `DIRECT_URL`                                                                           | Set this in the web environment if migrations need a direct connection or a session pooler. For Supabase, you can use the transaction pooler for `DATABASE_URL` and the session pooler for `DIRECT_URL`. Prisma CLI falls back to `DATABASE_URL` when `DIRECT_URL` is unset. |
| `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`                                                | Match these across both apps. Use the web URL that the browser actually loads, including its scheme and port. Set the web app's `ORIGIN` to the same URL.                                                                                                                    |
| `PUBLIC_WORKER_URL`                                                                    | Use a worker URL reachable from the browser and the web server. Match it to the configured worker port in local development. Leave this key present with an empty value for web-only development.                                                                            |
| `BUCKET_URL`, `BUCKET_PUBLIC_URL`                                                      | Use the provider's S3 API endpoint for `BUCKET_URL` and the public base URL of a dedicated screenshot bucket for `BUCKET_PUBLIC_URL`. The worker appends the object path to the public base URL, and the image proxy reads it without credentials.                           |
| `EDGE_AI_KEY`                                                                          | Keep the key present in the web file. Set a value only when configuring server-side text-to-speech.                                                                                                                                                                          |

### 4. Initialize the database

Run these commands from the repository root.

```sh
pnpm db:deploy
pnpm db:generate
```

`db:deploy` applies migrations from [`apps/web/prisma/migrations`](apps/web/prisma/migrations). `db:generate` generates the Prisma clients for both apps from their respective schemas.

> [!NOTE]
> If a database already has the complete `0_init` schema and lacks Prisma migration history, record that migration with `pnpm --filter sveltekasten-web exec prisma migrate resolve --applied 0_init` before running `pnpm db:deploy`. For a fresh database, start with `pnpm db:deploy`.

### 5. Start and try the app

```sh
pnpm dev
```

1. Open [`http://localhost:3000`](http://localhost:3000) and create an account with email and password.
2. Use **Quick Add** (`Alt + N`) to save a link. Open **Bookmarks** to see its metadata and, after the worker processes it, its screenshot.
3. Go to **Settings → Feeds** and add an RSS URL. Open **Feeds** to read entries once they have been fetched.

| Command          | Opens or starts                                                                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`       | Web app at `http://localhost:3000` and API worker at `http://localhost:8000` with the example configuration                               |
| `pnpm dev:web`   | Web app only. Set `PUBLIC_WORKER_URL=` to work without the worker. Bookmark screenshot generation and feed processing require the worker. |
| `pnpm dev:api`   | API worker only                                                                                                                           |
| `pnpm db:studio` | Prisma Studio using the web app's Prisma configuration                                                                                    |

<a name="architecture"></a>

## 🧭 Architecture

```mermaid
flowchart LR
    Browser["Browser"] --> Web["SvelteKit web app"]
    Web --> Database[("PostgreSQL")]
    Web -->|Queue jobs| Worker["Hono API worker"]
    Browser -->|Load proxied images| Worker
    Worker --> Database
    Worker --> Storage[("S3-compatible screenshot bucket")]
```

| Path                                                                                    | Responsibility                                                                                              |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [`apps/web/`](apps/web)                                                                 | SvelteKit UI, Better Auth, bookmark metadata, and application API routes                                    |
| [`apps/backend/`](apps/backend)                                                         | Hono API, screenshot capture with Playwright Chromium, image proxying, and RSS processing                   |
| [`apps/web/prisma/`](apps/web/prisma) and [`apps/backend/prisma/`](apps/backend/prisma) | Separate Prisma schemas and generated clients for the shared database. The web package owns the migrations. |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml)                                  | CI workflow for pushes to `main`, covering code quality, build and tests, and security scans                |

## ⌨️ Keyboard shortcuts

| Shortcut                              | Action                                  |
| ------------------------------------- | --------------------------------------- |
| `Alt + N`                             | Open Quick Add                          |
| `Ctrl / Cmd + K`                      | Open the command menu                   |
| `/`                                   | Focus search                            |
| `Shift + 1`, `Shift + 2`, `Shift + 3` | Open the dashboard, bookmarks, or feeds |
| `Ctrl / Cmd + /`                      | Show the full shortcut list             |

## 📦 Production build

Set `PUBLIC_WORKER_URL` and `EDGE_AI_KEY` in the web environment before building. SvelteKit reads these two variables at build time. Set `ORIGIN` and `BETTER_AUTH_URL` to the deployed web URL, point both apps at the production database, and configure the worker's screenshot bucket.

From the repository root, apply migrations and build both apps.

```sh
pnpm db:deploy
pnpm db:generate
pnpm build
```

Run the web server and worker in separate terminals. This example keeps the web app on port `3000` with the backend's `PORT=8000` from the environment file.

**Terminal 1 · Web**

```sh
cd apps/web
NODE_ENV=production PORT=3000 node --env-file=.env build/index.js
```

**Terminal 2 · Worker** (from the repository root)

```sh
NODE_ENV=production pnpm --filter sveltekasten-backend start
```

## 🛠️ Troubleshooting

| Symptom                                                | What to check                                                                                                                                                                                                                                                             |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prisma cannot connect or apply migrations              | Check the database host, credentials, and required SSL options. If your runtime connection uses a transaction pooler, set `DIRECT_URL` to a connection suitable for migrations.                                                                                           |
| A generated Prisma import is missing                   | Run `pnpm db:generate` from the root, then restart the development server.                                                                                                                                                                                                |
| Login fails or keeps redirecting                       | Check that the browser URL, `ORIGIN`, and `BETTER_AUTH_URL` agree. Confirm that both apps use the same `BETTER_AUTH_SECRET`.                                                                                                                                              |
| The worker reports `Object store credentials missing!` | Fill in `BUCKET_ACCESS_KEY`, `BUCKET_SECRET_KEY`, and `BUCKET_URL` in `apps/backend/.env`.                                                                                                                                                                                |
| Bookmark previews are missing                          | Verify that the worker is running, `PUBLIC_WORKER_URL` points to it, and the screenshot objects are readable through `BUCKET_PUBLIC_URL`. If the worker reports a missing Chromium executable, run `pnpm --filter sveltekasten-backend exec playwright install chromium`. |
| Feed entries stay empty                                | Make sure the worker is running and the subscription points to an RSS or Atom feed. Check the worker logs for fetch or parse errors.                                                                                                                                      |

<a name="contributing"></a>

## 🤝 Contributing

1. Update `main` and branch from it.

   ```sh
   git switch main
   git pull --ff-only
   git switch -c feat/short-description
   ```

2. Implement the change in the relevant package. If a shared database model changes, update both Prisma schema files, create a migration from the web package against your development database, and regenerate the clients.

   ```sh
   pnpm --filter sveltekasten-web db:migrate --name describe_the_change
   pnpm db:generate
   ```

3. Run the checks that cover your change.

   | Command                                                 | What it checks                                       |
   | ------------------------------------------------------- | ---------------------------------------------------- |
   | `pnpm lint`                                             | ESLint from the repository root                      |
   | `pnpm format`                                           | Prettier formatting                                  |
   | `pnpm check`                                            | SvelteKit and TypeScript diagnostics for the web app |
   | `pnpm --filter sveltekasten-backend test:coverage`      | Worker unit tests and coverage                       |
   | `python3 -m unittest discover -s .github/scripts/tests` | CI helper script tests                               |
   | `pnpm build`                                            | Production builds for both packages                  |

4. Stage and commit the changed files, then push your feature branch to the project repository.

   ```sh
   git add path/to/changed-file
   git commit -m "Describe the change"
   git push -u origin feat/short-description
   ```

   If you are contributing from a fork, push to your fork instead.

   ```sh
   git remote add fork https://github.com/YOUR-USERNAME/briefkasten.git
   git push -u fork feat/short-description
   ```

5. Open a pull request into `ervinaanggraini/briefkasten:main`. Describe what changed and how you tested it. Include screenshots for UI changes and migration steps for schema changes. Address review feedback by pushing updates to the same branch.

## 📄 License

Briefkasten is available under the [MIT License](LICENSE).
