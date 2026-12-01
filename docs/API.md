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
| GET | /applications | Yes | List. Query: status, q, page, limit, sort, `filter=upcoming-followups` (non-null follow-up date today or later, Asia/Kolkata calendar date) |
| POST | /applications | Yes | Create (company, role, location, jobUrl, salary, appliedOn, followUpOn, optional status); defaults to WISHLIST |
| GET | /applications/:id | Yes | Detail with notes and status history |
| PUT | /applications/:id | Yes | Update fields; a changed valid status is recorded in status_history |
| PATCH | /applications/:id/status | Yes | Change to any valid stage and atomically write status_history |
| DELETE | /applications/:id | Yes | Delete |
| POST | /applications/:id/notes | Yes | Add note |
| DELETE | /notes/:id | Yes | Delete note |
| GET | /stats | Yes | Counts per stage, total, status activity from the past 24 hours, upcoming follow-ups |

Application status history:

- New applications default to `WISHLIST`; an optional valid status may select another initial stage. Each receives one initial history entry from `null` to its created status.
- Valid statuses are `WISHLIST`, `APPLIED`, `INTERVIEW`, `OFFER`, and `REJECTED`. Any transition between these values is allowed.
- On PUT, omitting `status` preserves the current status. PUT and PATCH create exactly one history entry when the status actually changes; unchanged status creates none. The status update and history insert are atomic.
- The application detail response includes every `data.statusHistory` entry with `id`, `from_status`, `to_status`, and `changed_at`, scoped to that application. The API returns history oldest-first; the detail timeline preserves that order.
- MySQL pooled sessions use UTC so `changed_at` is serialized as a UTC ISO timestamp; the frontend formats it for `Asia/Kolkata` without changing the stored timestamp.
- Application `appliedOn` dates cannot be later than today in `Asia/Kolkata`; when `followUpOn` is supplied, it must be strictly later than `appliedOn`. These checks apply to both POST and PUT and return HTTP 400 on invalid input.

Status codes: 200, 201, 400 validation/reset token, 401 no/bad token, 403 not your data, 404, 409 duplicate email, 500, 503 SMTP unavailable.

General API traffic is limited to 1,000 requests per IP every 15 minutes; health checks are excluded. Login and registration are each limited to 10 attempts per IP every 15 minutes, and password reset endpoints are limited to five requests per IP every 15 minutes. Configure SMTP in `server/.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) and set `CLIENT_URL` to the frontend origin. Existing databases must receive the migration under `server/migrations/` before enabling password reset.
