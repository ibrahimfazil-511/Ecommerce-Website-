# Workspace Data Persistence Specification

**Status:** Approved for implementation

## Purpose

Persist the existing tasks, contacts, and workspace settings currently held in
Backend memory, while preserving the existing API contracts and dashboard
behavior.

## Scope

- Persist tasks, contacts, and settings through the existing Supabase client in
  the backend.
- Add Supabase Auth self-registration and email/password sign-in needed to
  isolate each account's data.
- Require a valid signed-in user for the existing data routes.
- Keep the existing Express routes and request/response shapes.
- Keep dashboard totals, status counts, priority counts, recent tasks, and
  company counts derived from persisted task and contact records.
- Preserve current validation, status codes, and not-found behavior.

## Existing Behavior to Preserve

### Tasks

- Fields: `id`, `title`, `description`, `status`, `priority`, and `dueDate`.
- Status values: `To do`, `In progress`, and `Done`.
- Priority values: `Low`, `Medium`, and `High`.
- Tasks are returned newest-first; the dashboard includes the five newest tasks.
- Existing create, update, and delete routes retain their current validation and
  response behavior.

### Contacts

- Fields: `id`, `name`, `email`, `company`, `role`, and `status`.
- Status values: `Active`, `Pending`, and `Inactive`.
- Contacts are returned newest-first.
- Existing create, update, and delete routes retain their current validation
  and response behavior.

### Settings

- One settings object with `workspaceName`, `ownerName`, `ownerTitle`, and
  `theme`.
- Theme values remain `light` and `dark`.
- Existing validation and response behavior remain unchanged.

### Dashboard

- Preserve the current response shape and calculations, using persisted data
  rather than process-local arrays.

## Acceptance Criteria

1. A user can self-register, sign in with email/password, and sign out.
2. Anonymous requests to workspace data routes receive `401`.
3. User A cannot read, modify, or delete User B's tasks, contacts, or settings.
4. Tasks, contacts, and settings remain available after a backend restart.
5. Existing API routes and frontend consumers continue to receive the same
   response shapes and status codes.
6. Existing validation and ordering behavior are preserved.
7. Dashboard aggregates match the persisted records.
8. Supabase failures return safe, explicit API errors; database details and
   credentials are not exposed in responses or logs.
9. Backend Supabase access remains server-side. No privileged key is placed in
   frontend code.
10. Tests cover persistence, ownership isolation, authentication boundaries,
   validation, not-found cases, dashboard aggregates,
   and safe database failures.

## Selected Data Access Model

- Each authenticated account owns its tasks, contacts, and settings.
- Every task and contact row is scoped to its owner; settings are unique per
  owner.
- Reads, updates, and deletes must be restricted to rows where `user_id` equals
  the authenticated Supabase user's ID.
- Inserts must assign `user_id` from the verified user session, never from
  client-supplied data.
- Enable RLS on every table. Policies must enforce ownership for each operation
  and deny anonymous access.
- The backend must preserve the signed-in user's Supabase access token so RLS
  evaluates the request as that user. Do not use a secret key to bypass RLS.

## Authentication Requirements

- Users may self-register and sign in with email and password using Supabase
  Auth.
- Authenticated requests are scoped to the Supabase user ID; the backend derives
  ownership from the verified session, never from request-body `user_id`.
- Anonymous requests to task, contact, settings, and dashboard data routes
  return `401`.
- A user requesting another user's record receives the existing not-found
  response; do not reveal that the record belongs to another account.
- Logout ends the local session. Password reset and social login providers are
  out of scope for this phase.

The backend currently has no authentication middleware and the frontend has no
authentication flow. These are required changes in the approved implementation
plan; they are not implemented by this draft.

## Approval Gate

The self-registration, email/password, per-account ownership, and RLS
requirements above reflect the user's selected scope. The complete
specification and implementation plan still require explicit approval before
any code, database table, or policy changes.

## Out of Scope

- New routes or business functionality.
- Cross-account sharing, admin roles, and tenant collaboration.
- Product catalog, order, or other e-commerce CRUD beyond the existing tasks,
  contacts, and settings APIs.
- Password reset and social login providers.
- Frontend redesign or unrelated API changes.
- Database tables, migrations, or RLS policies before approval.
- Importing process-local data; it is not durable and no migration source has
  been identified.
