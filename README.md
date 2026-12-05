# MicroJob

A site for small and local jobs. Members post work, others apply, and both sides
keep track of it: applications, chat, completion, pay received and reviews.

Built with Next.js (App Router), tRPC, Drizzle ORM on Neon Postgres, Better Auth,
nodemailer, Cloudinary for photos and Geoapify for addresses.

## Getting started

You need Node 22.12 or newer and [pnpm](https://pnpm.io).

```bash
pnpm install
cp .env.example .env     # then fill it in
pnpm db:migrate          # creates or updates the tables
pnpm dev                 # http://localhost:3000
```

Every setting is listed and explained in [`.env.example`](.env.example).

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Development server |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm typecheck` / `pnpm lint` | Types and code rules |
| `pnpm test` | Unit and integration tests |
| `pnpm test:e2e` | Browser tests (builds the site first) |
| `pnpm db:generate` | Writes a migration after changing `src/db/schema.ts` |
| `pnpm db:migrate [--prod]` | Applies pending migrations |
| `pnpm db:check [--prod]` | Lists rows that would block the unique keys |
| `pnpm db:usernames [--prod] [--apply]` | Lowercases old usernames |
| `pnpm db:baseline [--prod]` | For a database first created with `drizzle-kit push` |
| `pnpm admin:grant <email> [--prod] [--revoke]` | Gives or takes the administrator role |

`--prod` reads `DATABASE_URL` from `.env.prod`, which is never committed.

## Tests

Tests create and delete rows in the database of `.env`. They refuse to run when
it is the same database as `.env.prod`. Outside services are replaced by fakes:
no email is sent, and neither Cloudinary nor Geoapify is called. Browser tests
need port 3000 free; set `E2E_SKIP_BUILD=1` to reuse an existing build.

## Layout

- `src/app`: pages and routes
- `src/modules/<feature>`: the features, each with `server`, `ui`, `config` and
  `utils`. Only `server` folders may read the database.
- `src/db`: schema, and the columns that are safe to send to a browser
- `drizzle`: migrations
- `tests`: `unit`, `integration` and `e2e`

## Deploying

The site runs on Vercel, in the Singapore region (`vercel.json`).

1. Set every setting from `.env.example` in the project's environment variables.
   `BETTER_AUTH_URL` must be the real address of the site: links in emails, the
   sitemap and link previews use it.
2. Run `pnpm db:migrate --prod`, then push. A migration that removes something
   makes the old version fail until the new one is live, so push right away.
3. Make your own account an administrator: `pnpm admin:grant <email> --prod`.

### The daily job

Vercel calls `/api/cron/daily` once a day at 11:00 UTC with `CRON_SECRET`. It
completes work nobody answered about, announces reviews, sends reminders and
deletes abandoned uploads.

## Terms and privacy policy

`/terms` and `/privacy` are written from what the code does, in
`src/modules/legal/ui`. They are drafts, not legal advice. When a change needs
members to agree again, raise `TERMS_VERSION` in
`src/modules/legal/config/legal.ts`.

## Checklist before and after launch

- [ ] Have the terms and privacy policy reviewed, including whether Indonesian
      law requires an Indonesian-language version.
- [ ] Set `SUPPORT_EMAIL` and read the mail sent to it.
- [ ] Apply the Next.js security release of 15 December 2026 once it is out
      (`pnpm add next@<version>` and `pnpm add -D eslint-config-next@<version>`,
      then run the tests).
- [ ] On the live site, confirm that migrations ran, an administrator exists and
      the daily job succeeds (Vercel, Cron Jobs).
- [ ] Try the real emails: verification, password reset, a notification, a
      report alert and a suspension.
- [ ] Send one chat photo and check that it opens.
- [ ] Before charging users: Vercel's Hobby plan is non-commercial, Geoapify's
      free plan limits commercial use, and Gmail caps how many emails can be sent
      a day.
