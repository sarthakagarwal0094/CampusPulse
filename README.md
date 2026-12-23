# CampusPulse

CampusPulse is a React + Vite college event management frontend for administrators, coordinators, and students. It runs without a backend and stores its workspace in the current browser.
# Project Live at: https://campus-pulse-pi-sand.vercel.app/

## Features

- Role-based portals with protected routes and persistent sessions
- Event, venue, coordinator, registration, attendance, and certificate workflows
- Student personal and academic profiles with immutable academic fields in the student workflow
- Academic registration snapshots, participant search/filtering, and CSV export
- Attendance-based certificates, downloadable PDFs, CampusCred activity records, and analytics
- Responsive layouts and direct URL support through nested React Router routes

## Tech Stack

- React 19, Vite 8, React Router 7
- lucide-react, jsPDF, html-to-image, qrcode.react
- Browser localStorage repository (no API service is configured)

## Requirements and Installation

Use Node.js 22.12+ (Vite 8 requirement) and npm.

```sh
npm install
npm run dev
```

The Windows equivalent is `npm.cmd run dev`. Run static checks with `npm.cmd run lint` and `npm.cmd run build`. Preview a production build with `npm.cmd run preview`.

## Accounts

The seeded local workspace contains prototype account labels. Authentication uses the Supabase accounts and roles configured for this deployment; these demo addresses are not automatically created in Supabase:

| Role | Email |
| --- | --- |
| Administrator bootstrap email | `admin@campuspulse.demo` | admin123
| Coordinator | `coordinator@campuspulse.demo` | coordinator123
|student `2628mca0094@kiet.edu`   | 12345678
|coordinator `shivam@gmail.com`   |shivam123


| Student | `student@campuspulse.demo` |
| Student | `aditi.student@campuspulse.demo` |
| Student | `rohan.student@campuspulse.demo` |
| Student | `meera.student@campuspulse.demo` |

Other seeded coordinator labels use `coordinator-b@campuspulse.demo` and `coordinator-c@campuspulse.demo`. The old local prototype accepted any non-empty password and stored none, so there is no password to migrate. Supabase email is used as the login username; see the no-email account creation and password reset workflow in the [Supabase auth setup](docs/SUPABASE_AUTH_ADMIN_SETUP.md).

## Local Data

Sample events, coordinators, students, registrations, attendance, and certificates load when a data key is absent. Changes persist in browser localStorage. Admin → Settings has an explicit, confirmation-protected reset that restores the seeded workspace and clears locally created records for this application. It does not run automatically.

## Deployment

Build with `npm.cmd run build` and deploy the generated `dist/` directory. `public/_redirects` configures Netlify SPA fallback and `vercel.json` configures Vercel rewrites so nested React Router URLs resolve to `index.html`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` and in the hosting provider. Deploy the coordinator Edge Function as described in [the Supabase auth setup](docs/SUPABASE_AUTH_ADMIN_SETUP.md).

## Current Limitations

- Password-based login uses Supabase Auth. Coordinator creation and account recovery use server-side Supabase Edge Functions and do not send emails. Event and several administrative records remain browser-local.
- Locally generated attendance and CampusCred records are not institutionally verified. Legacy registrations are preserved; old records do not gain academic snapshot fields retroactively.
- The Supabase project must have the auth trigger, `profiles`, and `user_roles` configured. See [administrator and coordinator setup](docs/SUPABASE_AUTH_ADMIN_SETUP.md) and [the integration plan](docs/SUPABASE_INTEGRATION_PLAN.md).

## Documentation

- [Architecture](docs/PROJECT_ARCHITECTURE.md)
- [Supabase integration plan](docs/SUPABASE_INTEGRATION_PLAN.md)
- [Supabase administrator and coordinator setup](docs/SUPABASE_AUTH_ADMIN_SETUP.md)
- [Testing checklist](docs/TESTING_CHECKLIST.md)
