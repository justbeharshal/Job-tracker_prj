# Job Application Tracker

A full-stack application for organizing job applications across Wishlist, Applied, Interview, Offer, and Rejected stages.

**Deployment status:** Not deployed. Live demo URL: _Not available yet._

## Features

- Register and log in with JWT authentication; email-based password reset
- Create, view, edit, and delete applications
- Application list with debounced company/role search, stage filters, sorting, and pagination
- Application detail page with notes and complete status history
- Track applied and follow-up dates with client- and server-side validation
- Dashboard with status counts, recent activity, and upcoming follow-ups

## Tech stack

React (Vite), Tailwind CSS, React Router, Axios, Node.js, Express, MySQL (mysql2), JWT, bcrypt, and Joi

## Documentation

See the `docs/` folder for the API, architecture, build log, test checklist, and deployment instructions.

## Run locally

1. Clone the repository.
2. In `server/`, copy `.env.example` to `.env`, install dependencies, and configure a local MySQL database.
3. For a new database, apply `schema.sql`; for an existing database, follow the migration instructions in `docs/DEPLOY.md`.
4. Start the server with `npm run dev`.
5. In `client/`, copy `.env.example` to `.env`, install dependencies, and start the client with `npm run dev`.
