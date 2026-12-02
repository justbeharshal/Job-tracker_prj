# Job Application Tracker

A full-stack application for organizing job applications across Wishlist, Applied, Interview, Offer, and Rejected stages.

**Deployment status:** Not deployed. Live demo URL: _Not available yet._

## Features

- Register and log in with JWT authentication; email-based password reset
- Create, view, edit, and delete applications
- 5-stage drag-and-drop Kanban board (`Wishlist`, `Applied`, `Interview`, `Offer`, `Rejected`)
- Application list with debounced company/role search, stage filters, sorting, and pagination
- Application detail page with notes and complete status history
- Track applied and follow-up dates with client- and server-side validation
- Dashboard with status counts, recent activity, upcoming follow-ups, and recommended openings preview
- CV upload/paste keyword extraction and role-based job recommendations (`/recommendations`) with one-click Save to Wishlist

## Tech stack

React (Vite), Tailwind CSS, React Router, Axios, Node.js, Express, MySQL (mysql2), JWT, bcrypt, Joi, Multer, pdf-parse, and Nodemailer

## Documentation

See the `docs/` folder for the API, architecture, build log, test checklist, and deployment instructions.

## Local Setup Guide (Fresh Install & Teammate Pulls)

### Prerequisites
- **Node.js** `>= 20.0.0` (`node -v`)
- **MySQL** running locally (e.g., port `3306`)

### 1. Clone or Pull Latest Code
```bash
git clone https://github.com/justbeharshal/Job-tracker_prj.git
cd Job-tracker_prj
# Or if you already cloned the repo:
git checkout main && git pull origin main
```

### 2. Backend Setup (`server/`)
```bash
cd server
npm install
```
Copy `.env.example` to `.env` (if you don't already have `server/.env`) and update your values:
```bash
cp .env.example .env
```
Key environment variables in `server/.env`:
- `PORT=5000`
- `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=job_tracker`
- `JWT_SECRET` (set a long random string) and `JWT_EXPIRES_IN=7d`
- `CLIENT_URL=http://localhost:5173`
- **Optional SMTP** (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) — required only if testing forgot-password emails
- **Optional Adzuna API** (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`) — optional for extra job feed results (Remotive, Arbeitnow, and curated fallback work without any API key)

#### Database Setup & Migrations
- **First-time database setup**:
  ```bash
  mysql -u root < schema.sql
  npm run migrate
  ```
- **Existing database (after pulling new changes)**:
  ```bash
  npm run migrate
  ```
  (`npm run migrate` safely applies `001_add_password_reset_tokens.sql` and `002_add_user_cv_profiles.sql` and tracks them in `schema_migrations`.)

Start the backend dev server:
```bash
npm run dev
# Runs on http://localhost:5000 (health check: http://localhost:5000/api/health)
```

### 3. Frontend Setup (`client/`)
Open a new terminal tab:
```bash
cd client
npm install
cp .env.example .env   # sets VITE_API_URL=http://localhost:5000/api
npm run dev
# Runs on http://localhost:5173
```

### 4. Run Tests & Build Check
```bash
# Backend tests
cd server && npm test

# Frontend utility tests & production build
cd client && node --test test/*.test.js && npm run build
```
