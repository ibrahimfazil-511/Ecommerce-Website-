# E-commerce-only Project Transition

**Status:** Approved for implementation

## Purpose

Make the existing repository's runnable application functionality exclusively
about the e-commerce storefront. Keep the existing independent `Backend/` and
`Storefront/` applications; remove legacy workspace API functionality and
prepare user-reviewed SQL to remove its tables and establish the e-commerce
schema. Keep shared authentication and Supabase infrastructure.

This revision supplements the approved
`specs/ecommerce-storefront/spec.md`. It supersedes only its requirement to
leave workspace APIs unchanged. The e-commerce behavior and security decisions
in that approved specification remain in effect.

## Current Architecture to Preserve

- `Backend/` remains the single CommonJS Express application.
- `Storefront/` remains the independent React/Vite JavaScript application.
- Storefront REST requests continue through RTK Query to the existing `/store`
  backend routes.
- Supabase Auth, the shared token-verification middleware, and e-commerce RLS
  remain in use.
- The removed `Frontend/` application is not recreated.

## Scope

1. Remove workspace runtime routes for `/dashboard`, `/settings`, `/tasks`,
   and `/contacts`, including their validation schemas and service calls.
2. Remove workspace-only backend service code and tests when no longer used.
   Keep authentication helpers and other modules that are shared with e-commerce.
3. Keep the existing e-commerce REST contract:
   - Public active-product list, categories, and product details.
   - Guest or authenticated COD checkout.
   - Authenticated customers' own order history only.
   - Admin-only product create, update, list, and soft deactivation.
4. Keep the existing Storefront authentication, RTK Query integration,
   customer order-history screen, and admin product-management screen.
   The signed-in customer's dashboard in this scope is their own order history;
   no separate profile or saved-address data is added.
5. Keep customer ownership derived from the verified Supabase session. Keep
   admin authorization based on trusted server-managed
   `app_metadata.store_role`, enforced by the backend and RLS.
6. Update the backend root API index and focused tests so the runtime is
   identified as an e-commerce API and no longer advertises workspace routes.
   Keep `/api/health` and the existing safe 404/error handling.
7. Prepare SQL for the user to run manually that removes the named workspace
   tables `public.tasks`, `public.contacts`, and `public.settings`, and the
   existing e-commerce tables `public.order_items`, `public.orders`, and
   `public.products`, then creates the approved e-commerce schema, indexes,
   RLS policies, checkout RPC, and product-image Storage policies.
8. The user explicitly requests deletion of existing e-commerce table data.
   The SQL must clearly warn that rows in the named tables are permanently
   deleted, use dependency-safe drop order, and must not use `CASCADE`. If an
   unlisted object depends on a table, the script must fail rather than remove
   that object.
   The user also approved dropping the legacy `place_order`, `track_order`,
   and `place_order_atomic_v2` functions using the exact signatures reported
   by Supabase, before removing the old `orders` table.
9. Preserve prior migration history rather than rewriting already-applied
   migrations. The transition SQL must leave the final schema e-commerce-only.
   The assistant must not execute SQL, apply migrations, or make live database
   changes; the user reviews and runs the SQL in Supabase SQL Editor.

## Security and Data Requirements

- No user can read another user's order history.
- Guests cannot retrieve an order after checkout.
- Customers cannot grant themselves admin privileges.
- Do not add a service-role key to the Storefront.
- Do not accept client-supplied prices, totals, ownership IDs, or admin claims.
- Product deletion remains soft deactivation so order snapshots stay valid.
- Errors remain safe and must not expose database details or credentials.

## Acceptance Criteria

1. Only `Backend/` and `Storefront/` are runnable application folders; no
   `Frontend/` project is created.
2. Workspace endpoints no longer execute and return the standard 404 response.
3. Existing `/store` endpoint paths and authorization behavior are preserved.
4. Customer order history remains scoped to the verified user's own account.
5. Admin product creation, update, and deactivation remain protected by
   backend authorization and RLS.
6. Backend lint and tests pass; Storefront lint, tests, and build pass.
7. A reviewed SQL script is provided for deleting only the named workspace and
   e-commerce tables and creating the approved e-commerce schema; it is not
   run by the assistant.
8. No unrelated tables or dependent objects are dropped; no `CASCADE` is used.
9. Reports distinguish passing local checks from live Supabase behavior, which
   remains unverified until the user runs the reviewed SQL and validates it.

## Out of Scope

- Deleting data outside the specifically named workspace and e-commerce
  tables.
- The assistant applying SQL or modifying live Supabase state.
- Adding admin order management, category CRUD, customer administration,
  sales analytics, profile editing, or saved addresses.
- Changing the approved e-commerce data model, checkout pricing, or admin
  authorization model.

## Approval Gate

This revision requires explicit human approval of both this specification and
its implementation plan before SQL is prepared for the user. The requested
table drops permanently delete all rows in the named tables; the user must
review the warnings before running the SQL.
