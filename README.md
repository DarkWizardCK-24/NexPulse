# NexPulse web app

Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS 4, TanStack Query and Supabase Auth.

Every signed-in page renders in the browser (the Supabase session lives there) and talks to the NexPulse API
through this app's `/api/*` proxy, so the browser never needs CORS or a second address.

| Page | What it shows |
|---|---|
| `/` Overview | Is everything working, the 24-hour heartbeat strip, uptime, projects, open incidents |
| `/projects` | Your APIs; add one |
| `/projects/{id}` | Endpoints (monitor, check now), Import (FastAPI / OpenAPI / Postman), Credentials, Settings |
| `/monitors/{id}` | One endpoint's health: uptime 24 h / 7 d / 30 d, history, checks, check settings |
| `/incidents` | Outages, with timeline, emails sent, acknowledge / resolve |
| `/settings` | Email alerts: recipients, test email, delivery log; workspace name |
| `/system` | NexPulse checking itself: API, worker, databases, sign-in |

## Run locally

```bash
npm install
cp .env.example .env.local     # fill in the Supabase URL and anon key
npm run dev                    # http://localhost:3000, with the API on http://127.0.0.1:8000
```

**Before Supabase is connected**, turn on the local-only sign-in: set `NEXT_PUBLIC_DEV_LOGIN=true` and give
`DEV_LOGIN_SUPABASE_URL` / `DEV_LOGIN_JWT_SECRET` the same values as the API's `SUPABASE_URL` /
`SUPABASE_JWT_SECRET`. Any email then opens its own workspace. It works only under `npm run dev`; production
builds refuse it.

## Checks

```bash
npm run lint
npm run typecheck
npm run build
```

## API types

`src/lib/api-types.ts` is generated from the API's OpenAPI document, so field names always match the backend.
After changing the API:

```bash
# from backend/: write the current spec
ENVIRONMENT=test .venv/Scripts/python -c "import json; from app.main import create_app; print(json.dumps(create_app().openapi()))" > ../frontend/openapi.json
# from frontend/:
npm run api:types
```

## Deploy

With Docker Compose from the repository root (see `docker-compose.yml`): put the public Supabase values in
`frontend/.env.production`, then `docker compose up -d --build web`. Point Caddy at `127.0.0.1:3000`.
