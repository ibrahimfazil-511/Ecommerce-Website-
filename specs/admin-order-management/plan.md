# Admin Order Management Implementation Plan

**Status:** Local implementation and checks complete; database migration remains unapplied

## Gate 1: Approve the Specification

Review `spec.md`, especially:

- Admins can see all orders and delivery contact details.
- Status lifecycle: placed → processing → shipped → delivered, with permitted
  cancellation only before shipment.
- Cancellation restores stock exactly once and atomically.
- Customer order history remains private and owner-scoped.
- Existing product CRUD and checkout remain unchanged.

## Gate 2: Approve This Plan

Review the proposed file-level approach. No code changes or SQL migration are
created until both gates are explicitly approved.

## Implementation Sequence

1. Inspect current order schema/service mappings and test conventions.
2. Add admin order list/detail/status routes in `Backend/routes/storeRoutes.js`
   with existing authentication/admin middleware and Zod validation.
3. Add service methods to fetch paginated order summaries/details using the
   authenticated Supabase client, relying on RLS for admin order reads.
4. Add a new additive migration under `Backend/supabase/migrations/` to replace
   the single-status constraint, add admin read policies, and implement a
   tightly scoped status-transition RPC. Do not execute it.
5. Test the RPC contract with focused service/API tests for authorized reads,
   invalid transitions, safe error responses, and cancellation behavior.
6. Extend `Storefront/src/services/storeApi.js` with order-admin queries and
   mutations; invalidate order-history caches after status changes.
7. Extend the existing admin screen in `Storefront/src/App.jsx` with an Orders
   panel, status filter, details view, and permitted status controls. Preserve
   the existing Product panel.
8. Add focused Storefront tests where practical; run Backend lint/tests and
   Storefront lint/tests/build.
9. Report migration as prepared but unapplied, and note live Supabase behavior
   is unverified until user-run migration and authenticated testing.

## Stop Conditions

- The live schema differs from the approved e-commerce migration assumptions.
- Admin access cannot be enforced through trusted server metadata and RLS.
- Stock restoration cannot be made atomic with a single allowed cancellation.
- A schema change requires dropping existing order/product data.
- Either approval gate is incomplete.
