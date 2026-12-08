# Workspace Data Persistence Implementation Plan

**Status:** Approved for implementation

## Gate 1: Resolve and Approve Requirements

1. The selected access model is per-account ownership: each authenticated
   user may access only their own tasks, contacts, and settings.
2. The selected account flow is self-registration and email/password sign-in
   through Supabase Auth.
3. Approve the authentication boundary and ownership policy: backend routes
   require a valid Supabase user session, and requests preserve that user's
   token so RLS can enforce `auth.uid() = user_id`.
4. Approve the specification before implementation.

Do not proceed before explicit approval of the specification and plan.

## Gate 2: Approve Data Model and API Preservation

1. Define task, contact, and settings tables with a `user_id` ownership column
   referencing the authenticated account.
2. Make settings unique per user and preserve numeric IDs and newest-first
   ordering expected by current clients, or obtain explicit approval for any
   contract change.
3. Define constraints/defaults based on current validation.
4. Review ownership-aware RLS policies and the migration design for approval.

The migration file is prepared at
`Backend/supabase/migrations/202607110001_workspace_persistence.sql`. It has
not been applied to Supabase; review and apply it before using the persisted
API.

## Implementation Sequence (After Both Approval Gates)

1. Add the approved frontend Supabase Auth client using only public
   configuration, with self-registration, email/password sign-in, session
   persistence, and logout.
2. Add a minimal authentication gate around the existing workspace UI.
3. Add backend middleware that validates Supabase access tokens and denies
   anonymous access to the existing data routes.
4. Create a per-request backend Supabase client that preserves the verified
   user's token so database requests remain subject to RLS; never use a
   privileged key to bypass RLS.
5. Add approved database migrations with RLS enabled, `user_id` ownership
   columns, and `auth.uid() = user_id` policies.
6. Add focused backend services/repositories using the existing project
   architecture.
7. Replace process-local task, contact, and settings storage without changing
   existing routes or response contracts; derive ownership from the verified
   request identity.
8. Preserve dashboard aggregates using only the signed-in user's records.
9. Add focused automated tests for registration/sign-in, anonymous denial,
   cross-account isolation, persistence, validation, ordering, not-found
   behavior, dashboard calculations, and database failures.
10. Run backend lint and tests, then frontend lint and build.
11. Review RLS and confirm privileged credentials remain server-side.

## Stop Conditions

- No explicit approval of the specification and implementation plan.
- Any requirement would expose private data or privileged credentials.
- Any implementation requires new authentication or API behavior not approved
  in the specification.
