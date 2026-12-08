# E-commerce-only Project Transition Plan

**Status:** Approved. Workspace code cleanup is complete; SQL is prepared for
the user to review and run manually.

## Gate 1: Approve the Revised Specification

Approve `spec.md`, especially:

- Permanently deleting rows and tables for exactly `tasks`, `contacts`,
  `settings`, `order_items`, `orders`, and `products`.
- Recreating the e-commerce schema through SQL the user runs.
- Not deleting any unrelated tables or applying SQL through the assistant.

## Gate 2: Approve This Revised Plan

Review the destructive SQL plan. No revised SQL is supplied for execution
until both approval gates are complete.

## Implementation Steps

1. Keep the completed removal of workspace routes, schemas, service, and
   workspace-only tests. Keep shared authentication middleware, health, CORS,
   error handling, and `/store` routes.
2. Keep tests asserting workspace paths return 404 and Storefront order/admin
   product APIs remain protected.
3. Keep Storefront authentication, RTK Query, the customer's own order
   history, and admin product management unchanged unless a focused regression
   fix is required.
4. Prepare one SQL script for the user to run that drops the specifically named
   workspace and e-commerce tables in dependency-safe order, then creates the
   e-commerce schema, RLS, checkout RPC, and Storage policies.
   - Do not use `CASCADE`.
   - Do not drop unrelated tables, policies, or storage objects.
   - Warn that all rows in the named tables are permanently deleted.
   - Abort on incompatible pre-existing Storage bucket configuration.
5. Do not execute SQL or apply migrations. The user runs the reviewed script
   manually in Supabase SQL Editor.
6. Backend lint/tests and Storefront lint/tests/build have passed for the code
   cleanup; repeat them only if source code changes.

## Stop Conditions

- A dependency outside the named tables prevents safe drops without `CASCADE`.
- A live database operation would be required by the assistant.
- An existing Storage bucket has incompatible settings.
- Any requested change expands beyond the approved e-commerce specification.

## Expected Outcome

The backend exposes the approved `/store` e-commerce APIs and `/api/health`;
legacy workspace endpoints are no longer available. The Storefront remains
connected through RTK Query. Reviewed destructive SQL is delivered for the
user to run; the assistant makes no live database changes. Live catalog/order
functionality remains unverified until the user runs and validates that SQL.
