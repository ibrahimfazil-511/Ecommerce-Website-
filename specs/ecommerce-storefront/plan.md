# E-commerce Storefront Implementation Plan

**Status:** Approved; implementation is local, while live Supabase migration
and data behavior remain unverified.

## Gate 1: Approve Scope

Confirm the separate `Storefront/` app, guest COD checkout, optional
email/password customer accounts, PKR pricing, PKR 500 flat delivery fee,
Pakistan address fields, inventory tracking, product image storage, and the
guest-versus-account order-history behavior in `spec.md`.

## Gate 2: Approve Security Model, Data Model, and API

Review and approve before implementation:

1. Trusted store admins are manually allowlisted using server-managed
   `app_metadata.store_role = 'admin'`; public user metadata cannot grant
   privileges.
2. Product and Storage writes are admin-only in both the API and RLS.
3. Guest orders are created only through a constrained transactional Postgres
   `SECURITY DEFINER` RPC with a fixed search path, fully qualified names,
   strict validation, and narrowly granted execution. Public clients cannot
   directly read or mutate orders or order items.
4. The RPC derives an authenticated owner from `auth.uid()` or stores a null
   owner for guest orders, validates product activity and stock, computes
   current prices and delivery fee, and atomically persists the order and
   decrements stock.
5. Public product reads return active items only; customer order history is
   owner-scoped.
6. The new migration adds `products`, `orders`, `order_items`, RLS policies,
   the order RPC, and the `product-images` Storage bucket/policies. It must not
   alter the existing workspace tables or policies.
7. Review API routes and JSON contracts in `spec.md`, including the fact that
   guest orders have no later lookup endpoint and account history is available
   only for orders placed while signed in.

## Implementation Sequence (After Both Approval Gates)

1. Scaffold an independently runnable JavaScript/JSX React + Vite app under
   `Storefront/`, with its own package manifest, router, Redux store, and
   RTK Query API.
2. Add public Supabase configuration and optional email/password sign-in for
   customer order history. Keep checkout available to guests.
3. Add a new Supabase migration for product/order tables, indexes, RLS,
   Storage policies, and the constrained order RPC. Do not apply it without
   separate explicit instruction.
4. Add backend store route, validation, service, and authorization modules
   using existing CommonJS architecture and centralized Supabase configuration.
5. Implement public product queries, admin-only product CRUD, and
   server-validated transactional COD order creation/history.
6. Implement public image reads and admin-only Storage upload/update/delete.
7. Build the storefront product listing/detail, search/filter, browser-persisted
   cart, checkout, confirmation, account order history, and admin product
   screens.
8. Add focused backend and frontend tests for authorization, RLS, price and
   stock integrity, guest privacy, order ownership, and API error handling.
9. Run Storefront lint/build/tests and Backend lint/tests. Confirm the existing
   Frontend lint/build/tests still pass.
10. Report setup requirements for the new app, migration, admin metadata, Auth
    redirects, and Storage bucket.

## Stop Conditions

- Either approval gate is incomplete.
- The admin claim is client-editable or cannot be checked consistently by the
  backend and RLS.
- Guest checkout would permit public reads or arbitrary changes to persisted
  orders, prices, or stock.
- Any plan requires a `service_role` credential in browser code.
- The implementation would alter existing workspace APIs or data without a
  separately approved change.
