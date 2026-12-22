<div align="center">

# NexPulse

**Know the moment your API stops answering.**

Import your endpoints from a FastAPI, Express, NestJS or Laravel API in one step, watch their health around the clock,
and get an email when something goes down and again when it's back.

![Next.js](https://img.shields.io/badge/Next.js-16-0e1d25?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-0e1d25?logo=react&logoColor=86d2e3)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-0e1d25?logo=typescript&logoColor=86d2e3)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-0e1d25?logo=tailwindcss&logoColor=86d2e3)
![Supabase](https://img.shields.io/badge/Auth-Supabase-0e1d25?logo=supabase&logoColor=4cc38a)

<br>

<img src="docs/screenshots/overview.png" alt="NexPulse overview: a headline saying how many endpoints are down, the 24-hour heartbeat strip, uptime and response figures, projects and open incidents" width="900">

</div>

<br>

## What it does

| | |
|---|---|
| **Import, don't type** | Paste your API's address and NexPulse reads its OpenAPI document. FastAPI's `/openapi.json` is filled in for you; Swagger 2, OpenAPI 3 (JSON or YAML) and Postman collections work too. You preview every endpoint, choose what to import and what to watch, then confirm. Re-import any time: new, changed and removed endpoints are shown before anything changes. |
| **Safe by default** | Only `GET` and `HEAD` endpoints are ever health-checked, so monitoring never changes your data. Paths with parameters ask for a real example first (`/products/{id}` → `/products/1`). |
| **Protected endpoints** | Store a bearer token, API key header or basic login per project. It's encrypted on the server and never shown again. |
| **Health at a glance** | One sentence tells you whether everything is working. The heartbeat strip shows the last 24 hours: bar height is response time, colour is how many checks passed. |
| **Incidents** | An outage opens an incident with its cause and timeline. Acknowledge it so others know you're on it; it closes by itself when the endpoint recovers. |
| **Email alerts** | One email when an endpoint goes down, one when it recovers, optionally one when it gets slow. Hourly and daily limits mean a flapping API can't flood your inbox. |
| **It watches itself** | A NexPulse health page shows whether its own API, background checker, databases and sign-in are working. |

## Screens

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/endpoint-health.png" alt="One endpoint's health: status, uptime for 24 hours, 7 and 30 days, history strip, recent checks and check settings"></td>
    <td width="50%"><img src="docs/screenshots/incident.png" alt="An incident: how long it has been down, the cause, acknowledge and resolve, timeline and emails sent"></td>
  </tr>
  <tr>
    <td><b>Endpoint health</b><br>Uptime over 24 hours, 7 and 30 days, every check, status changes and check settings.</td>
    <td><b>Incident</b><br>What broke, since when, why, and which alert emails went out.</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/email-alerts.png" alt="Email alert settings: on or off, recovery and slow alerts, recipients, test email and the delivery log"></td>
    <td><img src="docs/screenshots/system-health.png" alt="NexPulse health: whether NexPulse itself, its databases, background checks and sign-in are working"></td>
  </tr>
  <tr>
    <td><b>Email alerts</b><br>Who gets emailed and when, a test button, and a log of every email.</td>
    <td><b>NexPulse health</b><br>Plain answers: is it working, are the databases connected, what failed last.</td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile.png" alt="The overview on a phone" width="260"><br>
  <sub>Works on a phone too.</sub>
</p>

## Design

A dark petrol palette chosen for a screen you leave open all day: softer than black, with green, amber and red
toned down so a real outage still stands out. Status is never colour alone: working, having problems and down
each have their own shape, so the dashboard reads the same with any colour vision. Plain sentence-case copy
("5 of 8 endpoints are down."), tabular figures, and a monospace face only where it means something: paths and URLs.
Keyboard focus is visible everywhere, the heartbeat strip can be read with the arrow keys, and motion respects
reduced-motion settings.

## Built with

- **Next.js 16** (App Router, Cache Components, Partial Prerendering, Turbopack) and **React 19**
- **TypeScript** in strict mode, with API types **generated from the backend's OpenAPI document**, so field names can't drift
- **Tailwind CSS 4** with a small token-based theme
- **TanStack Query** for data fetching, caching and live refresh
- **Supabase Auth**: email and password, magic link, sign-up
- Hand-built charts and components, no UI kit, no chart library

Signed-in pages render in the browser, where the session lives, and call the API through this app's own `/api`
proxy: one address, no CORS, and the API never has to be exposed on its own.

## Run it locally

Requires Node.js 20+ and the NexPulse API running (by default on `http://127.0.0.1:8000`).

```bash
npm install
cp .env.example .env.local     # add your Supabase project URL and publishable key
npm run dev                    # http://localhost:3000
```

| Setting | What it is |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The publishable (anon) key, public by design |
| `BACKEND_URL` | Where the API runs; `/api/*` and `/health/*` are passed on to it |
| `NEXT_PUBLIC_DEV_LOGIN` | `true` for an email-only sign-in while developing without Supabase (`npm run dev` only, refused in production builds) |

In Supabase, set **Authentication → URL Configuration → Site URL** to your app's address so confirmation emails
lead back to it.

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (standalone output) |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no output |
| `npm run api:types` | Regenerate `src/lib/api-types.ts` from `openapi.json` |

## Deploy

The included `Dockerfile` builds a small standalone image (non-root user, health check):

```bash
docker build --build-arg BACKEND_URL=http://api:8000 -t nexpulse-web .
docker run -p 3000:3000 nexpulse-web
```

Put the public Supabase values in `.env.production` before building. Place a reverse proxy such as Caddy in front for HTTPS.

## Project layout

```
src/
  app/
    (app)/            signed-in pages: overview, projects, monitors, incidents, settings, system
    login/            sign in, email link, new account
    api/dev-token/    development-only sign-in (disabled in production)
  components/
    pulse.tsx         the heartbeat strip
    shell.tsx         navigation, workspace switcher, session handling
    ui.tsx            buttons, fields, status marks, tables
    project/          endpoints, importer, credentials, project settings
  lib/                API client, auth, generated API types, formatting
```

<br>

<p align="center"><sub>NexPulse · API health monitoring</sub></p>
