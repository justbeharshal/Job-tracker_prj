# API Specification

Base path `/api`. Protected routes need `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | /auth/register | No | Create user (name, email, password) |
| POST | /auth/login | No | Returns token and user |
| POST | /auth/forgot-password | No | Request a password reset email (`{ email }`); response does not reveal whether the account exists |
| POST | /auth/reset-password | No | Set a new password using `{ token, password }`; tokens expire after 15 minutes and are single-use |
| GET | /auth/me | Yes | Current user |
| PATCH | /auth/profile | Yes | Update current user's name and email |
| POST | /auth/change-password | Yes | Change password using `{ currentPassword, password }` |
| DELETE | /auth/account | Yes | Permanently delete account and associated tracking data using `{ password }` |
| GET | /applications | Yes | List. Query: status, q, page, limit, sort |
| POST | /applications | Yes | Create (company, role, location, jobUrl, salary, status, appliedOn, followUpOn) |
| GET | /applications/:id | Yes | Detail with notes and status history |
| PUT | /applications/:id | Yes | Update fields |
| PATCH | /applications/:id/status | Yes | Change stage, write status_history |
| DELETE | /applications/:id | Yes | Delete |
| POST | /applications/:id/notes | Yes | Add note |
| DELETE | /notes/:id | Yes | Delete note |
| GET | /stats | Yes | Counts per stage, total, recent activity, upcoming follow-ups |

Status codes: 200, 201, 400 validation/reset token, 401 no/bad token, 403 not your data, 404, 409 duplicate email, 500, 503 SMTP unavailable.

General API traffic is limited to 1,000 requests per IP every 15 minutes; health checks are excluded. Login and registration are each limited to 10 attempts per IP every 15 minutes, and password reset endpoints are limited to five requests per IP every 15 minutes. Configure SMTP in `server/.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) and set `CLIENT_URL` to the frontend origin. Existing databases must receive the migration under `server/migrations/` before enabling password reset.
