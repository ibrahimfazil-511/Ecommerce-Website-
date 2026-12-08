# Project Constitution

This constitution is the source of truth for architecture and development. Changes to these principles require explicit human approval.

## Architecture

- Keep the frontend and backend independently runnable and communicate through documented REST APIs.
- Keep presentation, state management, API access, validation, and persistence responsibilities in their established layers.
- Do not add business functionality or alter approved architecture without an approved feature specification and implementation plan.
- Preserve existing behavior when preparing the codebase for future features.

## JavaScript-only development

- Use JavaScript and JSX (`.js` and `.jsx`) throughout this project.
- Do not create TypeScript files, install TypeScript, or introduce TypeScript syntax.
- Keep JavaScript path aliases consistent between Vite and `jsconfig.json`.

## Frontend

- Use React with Vite. Keep components focused and reusable; keep pages and layouts separate from feature logic.
- Use Tailwind CSS for utility styling and shadcn/ui components in `src/components/ui`. Customize generated components only when a specification requires it.
- Put shared UI helpers in `src/lib` and keep UI primitives under `src/components/ui`.
- Use React Router for approved page routing; do not create pages or dashboard features as part of project setup.
- Use Redux Toolkit for shared client state and RTK Query for server state. Register each API reducer and middleware in `src/app/store.js`.
- Read backend URLs from frontend environment variables. Never place privileged credentials or server secrets in frontend variables.

## Backend and API

- Use Node.js and Express with REST conventions, JSON request/response bodies, consistent status codes, and safe error responses.
- Validate incoming data with Zod at the API boundary. Do not trust client-side validation or authorization.
- Use centralized error handling, secure CORS configuration, Helmet, and clear 404 responses.
- Keep route, controller, service, validation, configuration, and utility concerns in their respective backend directories.
- Existing `Backend/App.js` currently uses CommonJS. Do not mix module systems or migrate it to ES modules without explicit human approval; the planned target is ES modules after that approval.
- Do not expose implementation details, stack traces, secrets, or sensitive database information in API responses.

## Supabase and data access

- Access Supabase through centralized backend configuration and server-side environment variables.
- Never expose a Supabase `service_role` key in frontend code or commit credentials.
- Design database access to respect Row Level Security (RLS); never bypass authorization checks.
- Do not create tables, authentication flows, storage flows, or business endpoints without an approved specification.

## Coding and naming standards

- Prefer small, readable modules and existing project conventions over unnecessary abstractions.
- Use descriptive camelCase for JavaScript identifiers, PascalCase for React components, and kebab-case for feature directories and specs.
- Handle errors explicitly; do not silently swallow failures or return success-shaped fallbacks.
- Keep comments limited to non-obvious intent.

## Testing and error handling

- Add focused tests for specified behavior and relevant edge cases.
- Run the relevant lint, build, and test commands after changes; report failures accurately.
- Use centralized error handling and return consistent, safe API error shapes.

## Environment variables

- Keep local `.env` files untracked and provide only non-secret placeholders in `.env.example`.
- Prefix browser-exposed Vite variables with `VITE_`; only public configuration may use that prefix.
- Validate required server environment variables when the corresponding integration is used.

## Spec Driven Development workflow

1. Research existing behavior and architecture when relevant.
2. Write a feature specification with scope, acceptance criteria, and edge cases.
3. Prepare and review an implementation plan, data model, and API contracts.
4. Break approved work into atomic tasks.
5. Implement one approved task at a time and test it.
6. Validate the result against the specification and report gaps.

Human approval is required at specification and plan gates before feature implementation, and before any architectural migration. Project initialization does not authorize feature specifications or e-commerce functionality.
