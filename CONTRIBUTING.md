# Contributing to the NexPulse web app

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

## Before you start

- For anything bigger than a small fix, open an issue first so we can agree on the approach.
- Security problems are reported privately, never in an issue: see [SECURITY.md](SECURITY.md).
- By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
- The API lives in [NexPulse-Backend](https://github.com/DarkWizardCK-24/NexPulse-Backend).

## Local setup

Node.js 22 and npm.

```bash
npm ci
npm run dev        # http://localhost:3000
```

The app passes `/api/*` and `/health/*` to the NexPulse API (`BACKEND_URL`, default `http://127.0.0.1:8000`).
For real sign-in, put `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
Set `NEXT_PUBLIC_SITE_URL` (for example `https://nex-pulse.vercel.app`) so links in sign-up and sign-in emails open
the live app; Supabase must list that address under Authentication → URL Configuration → Redirect URLs.
Never commit `.env` files.

When the API changes, refresh the generated types from its `openapi.json`:

```bash
npm run api:types
```

## Checks (the same ones CI runs)

```bash
npm run lint
npm run typecheck
npm run build
```

On a fresh clone, run `npm run dev` or `npx next typegen` once before `npm run typecheck`, so the generated
Next.js route types exist.

## UI guidelines

- Keep to the existing design: calm dark palette, status never shown by colour alone, plain sentence-case copy.
- Everything must work with the keyboard and show visible focus; respect reduced-motion settings.
- Check new screens at phone width too. Attach before/after screenshots to the pull request.

## Pull requests

1. Branch from `main` and keep the change focused.
2. Make sure the checks above pass.
3. Describe what changed and why, and fill in the pull request template.

Use short, imperative commit messages, for example `Add incident filter to overview`.

By contributing you agree that your contributions are licensed under the [MIT License](LICENSE).

## Deploying (Vercel)

Production deploys only through the **Deploy** workflow (`.github/workflows/deploy.yml`). On every push to `main`:

```
lint + typecheck + build ──┐
                           ├──▶ vercel deploy --prod (waits for the build) ──▶ live site must answer
docker build ──────────────┘
```

If any check fails, nothing is deployed and the site keeps serving the last good version. `vercel.json` turns off
Vercel's own deploys of `main`; pull request previews still happen.

One-time setup (repository secrets, never committed):

1. `VERCEL_TOKEN`: create one at vercel.com/account/tokens, scoped to the account or team that owns the project.
2. `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`: Project → Settings → General shows the Project ID; the Team ID (or, on a
   personal account, your user ID under Account Settings) is the org ID. `vercel link` also writes both to
   `.vercel/project.json`.

```bash
gh secret set VERCEL_TOKEN
gh secret set VERCEL_ORG_ID
gh secret set VERCEL_PROJECT_ID
```

To redeploy by hand, run the workflow from the Actions tab (it checks everything again first).
