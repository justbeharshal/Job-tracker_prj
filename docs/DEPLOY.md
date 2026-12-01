# Deployment

**Current status:** The application is not deployed. The URLs and provider environment settings below have not been verified.

| Part | Host | URL | Env set? |
|---|---|---|---|
| MySQL | Railway or Aiven (planned options) | Not provided | Not verifiable |
| API | Render (planned) | Not provided | Not verifiable |
| Client | Vercel (planned) | Not provided | Not verifiable |

## Steps
1. For a new database, run `server/schema.sql` once.
2. For an existing database, take a backup and run `npm run migrate` from `server/` before starting the new application version. Do not run the migration against production without the required approval and backup.
3. Deploy `server/` to Render; set PORT, DB_*, JWT_SECRET, JWT_EXPIRES_IN, CLIENT_URL (the Vercel URL)
4. Deploy `client/` to Vercel; set VITE_API_URL to the Render URL + /api
5. Update CLIENT_URL on Render if the Vercel URL changed
6. Run the full TEST_CHECKLIST on the live site
7. Put the live link in README.md

The migration is repeatable and tracked in the `schema_migrations` table. It adds `users.token_version` only when absent and creates `password_reset_tokens` with `IF NOT EXISTS`; rerunning it does not modify existing user or application rows. No deployment or migration is claimed to have been completed.
