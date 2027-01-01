# Local development

## Required software

| Tool | Version | Needed for |
|---|---|---|
| JDK | **21** (e.g. Eclipse Temurin 21) | Building and running the backend |
| Node.js | **22** (npm 10) | Building and running the frontend |
| Docker (Docker Desktop or Engine + Compose v2) | recent | Local PostgreSQL and the PostgreSQL integration tests |
| Supabase project | hosted project **or** the Supabase CLI local stack | Real sign-up/sign-in |
| Maven | not required | The Maven wrapper (`backend/mvnw`) downloads Maven itself |

## Supabase setup

The backend needs only your project's **URL** (it fetches the public signing keys); the
frontend needs the URL and the **publishable (anon) key**. No secret or service-role key is
used anywhere in this project — never put one in a `VITE_` variable.

**Hosted project:**

1. Create a project at supabase.com.
2. *Authentication → Sign In / Providers*: keep **Email** enabled. Choose whether
   **Confirm email** is on (the register page handles both cases).
3. *Authentication → URL Configuration*: set **Site URL** to `http://localhost:5173` and add
   `http://localhost:5173/login` (email confirmation) and `http://localhost:5173/reset-password`
   (password recovery) to the redirect URLs. Production settings (Confirm email, SMTP, rate limits,
   exact redirect URLs): [docs/PRODUCTION_READINESS.md §5](PRODUCTION_READINESS.md).
4. *Project Settings → JWT Keys*: make sure the project uses **JWT Signing Keys**
   (asymmetric, ES256 or RS256). Projects still on the legacy shared JWT secret must migrate:
   the backend deliberately rejects HS256 tokens.
5. Copy the project URL and the publishable key (*Project Settings → API Keys*).

**Local alternative:** with the Supabase CLI, `supabase start` runs Auth at
`http://127.0.0.1:54321` — the default `SUPABASE_URL` of the `local` profile. Use the
publishable/anon key it prints.

## Running locally

1. **Database** (from the repository root):
   ```bash
   docker compose up -d
   ```
2. **Backend** (from `backend/`; on Windows use `mvnw.cmd`). Set `SUPABASE_URL` unless you
   use the Supabase CLI default:
   ```bash
   SUPABASE_URL=https://your-project-ref.supabase.co ./mvnw spring-boot:run
   ```
   In PowerShell run the following instead.
   ```powershell
   $env:SUPABASE_URL = "https://your-project-ref.supabase.co"
   .\mvnw.cmd spring-boot:run
   ```
   Check it: `curl http://localhost:8080/api/v1/health`. Flyway applies migrations on start.
3. **Frontend** (from `frontend/`):
   ```bash
   cp -n .env.example .env.local
   ```
   In PowerShell use `if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }`.
   Edit `.env.local` (API URL, Supabase URL, publishable key), then:
   ```bash
   npm ci
   npm run dev
   ```
   Open http://localhost:5173. The dev server must run on port 5173 because that origin
   is on the backend's CORS allow-list.

## Running tests

Backend (from `backend/`):

```bash
./mvnw test      # unit, JWT and web-slice tests (no Docker needed)
./mvnw verify    # + PostgreSQL integration tests via Testcontainers (needs Docker)
```

Integration tests (`*IT`) are **skipped, not failed**, when no Docker daemon is available;
CI requires Docker, so they cannot be silently skipped there. Authentication tests sign real
ES256 tokens against an in-process JWKS server — no Supabase project or network is needed.

Frontend (from `frontend/`):

```bash
npm ci
npm test         # Vitest + Testing Library
npm run lint     # oxlint
npm run build    # type-check (tsc -b) + production build
npx playwright install chromium
npm run test:e2e # visitor flows on an isolated Vite server, no accounts needed
```

On Windows, use `.\mvnw.cmd` for Maven. To run the browser tests with installed Chrome instead of downloading Chromium, set `$env:PLAYWRIGHT_CHANNEL = "chrome"` in PowerShell.

## Environment variables

Backend — see [.env.example](../.env.example). Spring Boot does not read `.env` files itself:
set the variables in your shell or IDE run configuration (Docker Compose does read `.env`).

| Variable | Default (`local`) | `prod` | Purpose |
|---|---|---|---|
| `SPRING_PROFILES_ACTIVE` | `local` | `prod` (set in the Docker image) | Profile selection |
| `DB_URL` | `jdbc:postgresql://localhost:5432/strategy` | **required** | JDBC URL (Supabase: direct or session-mode connection) |
| `DB_USERNAME` / `DB_PASSWORD` | `strategy` / `strategy` | **required** | Database credentials |
| `DB_POOL_SIZE` | `10` | `10` | Hikari maximum pool size |
| `SERVER_PORT` | `8080` | `8080` | HTTP port |
| `SUPABASE_URL` | `http://127.0.0.1:54321` (Supabase CLI) | **required** | Project URL; issuer and JWKS are derived from it |
| `SUPABASE_JWT_AUDIENCE` | `authenticated` | `authenticated` | Required `aud` claim |
| `SUPABASE_JWT_ALGORITHMS` | `ES256,RS256` | `ES256,RS256` | Accepted (asymmetric) signing algorithms |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | **set to the frontend origin** | Browser origins allowed to call the API |
| `RATE_LIMITS_ENABLED` | `true` | `true` | Per-account request budgets (policies in `application.yml`) |
| `GAME_MAX_UNFINISHED_PER_PLAYER` | `10` | `10` | Lobbies and running games per account |
| `LEGAL_TERMS_VERSION` / `LEGAL_PRIVACY_VERSION` | `1.0` | must match `frontend/src/legal/documents.ts` | Versions players accept |
| `LEGAL_REQUIRE_ACCEPTANCE` | `true` | `true` | Refuse game requests until accepted |
| `POSTGRES_*` | `strategy` …, port `5432` | — | Compose database only |

Production-only variables (migration role, proxy headers, thread limits) are listed in
[deploy/.env.production.example](../deploy/.env.production.example).

Frontend — see [frontend/.env.example](../frontend/.env.example) (copy to `.env.local`, git-ignored):

| Variable | Example | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:8080` | Spring API origin |
| `VITE_SUPABASE_URL` | `https://your-project-ref.supabase.co` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` (or legacy anon key) | Public client key — **never** the secret/service-role key |

Never commit real credentials. `.env` and `.env.local` are git-ignored.

## Docker image

```bash
cd backend
docker build -t strategy-backend .
docker run --rm -p 8080:8080 -e DB_URL=... -e DB_USERNAME=... -e DB_PASSWORD=... \
  -e SUPABASE_URL=... -e CORS_ALLOWED_ORIGINS=... strategy-backend
```

The image runs the `prod` profile as a non-root user and logs structured JSON (ECS).
