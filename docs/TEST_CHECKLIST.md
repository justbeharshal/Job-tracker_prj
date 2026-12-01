# Test Checklist

The project owner reports that items 1–10 below were manually verified. Their checked status records owner-performed manual verification; it is not a claim that the automated test suite executed each scenario. Item 11 remains pending until deployment.

- [x] **Owner manually verified:** Registering with a duplicate email returns 409
- [x] **Owner manually verified:** Logging in with a wrong password returns 401
- [x] **Owner manually verified:** A protected route without a token returns 401
- [x] **Owner manually verified:** User B cannot read, edit, or delete User A's application
- [x] **Owner manually verified:** Creating an application with a missing role returns 400
- [x] **Owner manually verified:** Changing stage writes a `status_history` row
- [x] **Owner manually verified:** Search, stage filter, and pagination work together
- [x] **Owner manually verified:** Deleting an application removes its notes and history
- [x] **Owner manually verified:** Dashboard counts match the database
- [x] **Owner manually verified:** Refresh keeps the user logged in; logout clears the token
- [ ] **Pending deployment:** Live site works after deploy (CORS and environment variables verified)

## Automated verification run locally

- Backend: `npm test` — 18 tests passed.
- Client: `node --test test/*.test.js` — 7 tests passed.
- Client production build: `npm run build` — passed.

These automated tests include mocked service/database checks and do not replace the owner's manual checks. No live database, browser end-to-end, or production deployment test was run as part of this verification.
